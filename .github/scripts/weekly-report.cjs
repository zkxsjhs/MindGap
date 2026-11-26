// 生成开发周报 issue：按模块汇总过去 7 天合并的 PR、关闭的任务、各里程碑进度和还没完成的 P0 任务。
const MODULES = [
  ['shell', '成员 1 · 外壳与公共部分'],
  ['timeline', '成员 2 · 课程表、今日与专注'],
  ['courseware', '成员 3 · 课件库与阅读器'],
  ['notes-code-ai', '成员 4 · 笔记、代码库与 AI'],
  ['harmony', '成员 5 · 鸿蒙端与服务卡片'],
]
const DAY = 24 * 3600 * 1000

function day(date) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: 'numeric',
    day: 'numeric',
  }).format(date)
}

function labelsOf(item) {
  return (item.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name))
}

function moduleOf(item) {
  const names = labelsOf(item)
  return MODULES.find(([key]) => names.includes(key))?.[0] ?? 'other'
}

// PR 模板“AI 使用”一节里的“工具：”一行
function aiTool(body) {
  const match = /^\s*-\s*工具[:：][ \t]*(.*)$/m.exec(body ?? '')
  const tool = match?.[1]?.replace(/<!--.*?-->/g, '').trim()
  return tool || '未填写'
}

function buildReport({ prs, closed, openP0, milestones, start, end }) {
  const lines = [
    `统计时间：${day(start)}–${day(end)}（北京时间），由“开发周报”工作流自动生成。周会时在下面评论本周问题和下周计划。`,
    '',
    `本周合并 PR **${prs.length}** 个，关闭任务或问题 **${closed.length}** 个。`,
    '',
  ]
  for (const [key, title] of [...MODULES, ['other', '未标模块']]) {
    const p = prs.filter((x) => moduleOf(x) === key)
    const c = closed.filter((x) => moduleOf(x) === key)
    const o = openP0.filter((x) => moduleOf(x) === key)
    if (key === 'other' && !p.length && !c.length) continue
    lines.push(`### ${title}`, '')
    if (p.length) {
      lines.push('合并的 PR：')
      for (const x of p)
        lines.push(`- #${x.number} ${x.title}（@${x.user?.login}，AI：${aiTool(x.body)}）`)
    } else lines.push('合并的 PR：无')
    if (c.length) {
      lines.push('', '关闭的任务：')
      for (const x of c) lines.push(`- #${x.number} ${x.title}`)
    }
    if (o.length) {
      lines.push('', '还没完成的 P0：')
      for (const x of o) {
        const who = x.assignees?.length ? x.assignees.map((a) => '@' + a.login).join(' ') : '未分配'
        lines.push(`- #${x.number} ${x.title}（${who}）`)
      }
    }
    lines.push('')
  }
  if (milestones.length) {
    lines.push('### 里程碑进度', '', '| 里程碑 | 截止 | 完成 |', '| --- | --- | --- |')
    for (const m of milestones) {
      const total = m.open_issues + m.closed_issues
      const due = m.due_on ? day(new Date(m.due_on)) : '—'
      lines.push(`| ${m.title} | ${due} | ${m.closed_issues} / ${total} |`)
    }
    lines.push('')
  }
  const authors = new Map()
  for (const x of prs) authors.set(x.user?.login, (authors.get(x.user?.login) ?? 0) + 1)
  if (authors.size) {
    lines.push('### 本周提交者', '')
    lines.push([...authors].map(([login, n]) => `@${login} ${n} 个 PR`).join('，'), '')
  }
  return lines.join('\n')
}

async function weeklyReport({ github, context, core, now = new Date() }) {
  const { owner, repo } = context.repo
  const end = now
  const start = new Date(end.getTime() - 7 * DAY)
  const inWindow = (iso) => iso && new Date(iso) >= start && new Date(iso) < end

  const pulls = await github.paginate(github.rest.pulls.list, {
    owner,
    repo,
    state: 'closed',
    sort: 'updated',
    direction: 'desc',
    per_page: 100,
  })
  const prs = pulls.filter((p) => inWindow(p.merged_at))
  const issues = await github.paginate(github.rest.issues.listForRepo, {
    owner,
    repo,
    state: 'closed',
    since: start.toISOString(),
    per_page: 100,
  })
  const closed = issues.filter(
    (i) => !i.pull_request && inWindow(i.closed_at) && !labelsOf(i).includes('周报'),
  )
  const openP0 = (
    await github.paginate(github.rest.issues.listForRepo, {
      owner,
      repo,
      state: 'open',
      labels: 'P0',
      per_page: 100,
    })
  ).filter((i) => !i.pull_request)
  const milestones = await github.paginate(github.rest.issues.listMilestones, {
    owner,
    repo,
    state: 'open',
    sort: 'due_on',
    direction: 'asc',
    per_page: 100,
  })

  const body = buildReport({ prs, closed, openP0, milestones, start, end })
  const title = `开发周报 ${day(start)}–${day(end)}`
  // 上一期周报关闭，评论保留在原 issue 里
  const previous = await github.paginate(github.rest.issues.listForRepo, {
    owner,
    repo,
    state: 'open',
    labels: '周报',
    per_page: 100,
  })
  const { data: created } = await github.rest.issues.create({
    owner,
    repo,
    title,
    body,
    labels: ['周报'],
  })
  for (const old of previous) {
    await github.rest.issues.update({ owner, repo, issue_number: old.number, state: 'closed' })
  }
  core.info(`已生成 #${created.number} ${title}`)
  return created
}

module.exports = weeklyReport
module.exports.buildReport = buildReport
module.exports.aiTool = aiTool
