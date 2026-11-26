// 初始化 GitHub 项目：按 .github/project/tasks.json 创建标签、里程碑和任务 issue，可重复运行，已存在的不会重复创建。
const fs = require('node:fs')
const path = require('node:path')

module.exports = async function setupProject({ github, context, core, members = {}, dataFile }) {
  const { owner, repo } = context.repo
  const file =
    dataFile ?? path.join(process.env.GITHUB_WORKSPACE ?? '.', '.github/project/tasks.json')
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  const report = { labels: [], milestones: [], issues: [], skipped: [], warnings: [] }

  // 标签：只补缺少的，已有标签的颜色和说明保持组员的设置
  const labels = await github.paginate(github.rest.issues.listLabelsForRepo, {
    owner,
    repo,
    per_page: 100,
  })
  const labelNames = new Set(labels.map((l) => l.name))
  for (const label of data.labels) {
    if (labelNames.has(label.name)) continue
    await github.rest.issues.createLabel({ owner, repo, ...label })
    report.labels.push(label.name)
  }

  // 里程碑：按标题匹配
  const milestones = await github.paginate(github.rest.issues.listMilestones, {
    owner,
    repo,
    state: 'all',
    per_page: 100,
  })
  const milestoneNumber = new Map(milestones.map((m) => [m.title, m.number]))
  for (const m of data.milestones) {
    if (milestoneNumber.has(m.title)) continue
    const { data: created } = await github.rest.issues.createMilestone({ owner, repo, ...m })
    milestoneNumber.set(m.title, created.number)
    report.milestones.push(m.title)
  }

  // 任务 issue：标题以“编号 + 空格”开头的视为已创建
  const existing = await github.paginate(github.rest.issues.listForRepo, {
    owner,
    repo,
    state: 'all',
    per_page: 100,
  })
  const titles = existing.filter((i) => !i.pull_request).map((i) => i.title)
  for (const task of data.issues) {
    if (titles.some((t) => t.startsWith(task.key + ' '))) {
      report.skipped.push(task.key)
      continue
    }
    const login = String(members[task.member] ?? '')
      .trim()
      .replace(/^@/, '')
    const params = {
      owner,
      repo,
      title: task.title,
      body: task.body,
      labels: task.labels,
      milestone: milestoneNumber.get(task.milestone),
    }
    let created
    try {
      ;({ data: created } = await github.rest.issues.create(
        login ? { ...params, assignees: [login] } : params,
      ))
    } catch (error) {
      if (!login || error.status !== 422) throw error
      // 用户名写错或对方还不是协作者：先不分配，提醒组长
      report.warnings.push(`${task.key}：无法分配给 ${login}，请确认用户名并邀请为协作者后手动分配`)
      ;({ data: created } = await github.rest.issues.create(params))
    }
    titles.push(task.title)
    report.issues.push(`#${created.number} ${task.title}`)
  }

  for (const w of report.warnings) core.warning(w)
  await core.summary
    .addHeading('初始化结果', 2)
    .addList([
      `新建标签 ${report.labels.length} 个`,
      `新建里程碑 ${report.milestones.length} 个`,
      `新建任务 ${report.issues.length} 个，已存在而跳过 ${report.skipped.length} 个`,
    ])
    .addList(report.issues.length ? report.issues : ['没有新建任务'])
    .write()
  return report
}
