// 用内存里的假 GitHub 接口测试 .github/scripts 下的初始化、PR 规范和周报脚本。
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const dir = fileURLToPath(new URL('../../.github/', import.meta.url))
const setup = require(dir + 'scripts/setup-project.cjs')
const check = require(dir + 'scripts/pr-check.cjs')
const weekly = require(dir + 'scripts/weekly-report.cjs')
const dataFile = dir + 'project/tasks.json'
const template = readFileSync(dir + 'PULL_REQUEST_TEMPLATE.md', 'utf8')
const filled = template
  .replace('Closes #\n', 'Closes #12\n')
  .replace('- 工具：\n', '- 工具：Trae\n')

function fakeGitHub() {
  const db = {
    labels: [{ name: 'bug' }],
    milestones: [],
    issues: [],
    pulls: [],
    files: {},
    added: [],
  }
  let next = 0
  const hasLabel = (item, name) => item.labels.some((l) => l.name === name)
  const issues = {
    listLabelsForRepo: async () => ({ data: db.labels }),
    createLabel: async (p) => {
      db.labels.push({ name: p.name })
      return { data: p }
    },
    listMilestones: async (p) => ({
      data: db.milestones.filter((m) => p.state === 'all' || m.state === p.state),
    }),
    createMilestone: async (p) => {
      const m = { ...p, number: ++next, state: 'open', open_issues: 0, closed_issues: 0 }
      db.milestones.push(m)
      return { data: m }
    },
    listForRepo: async (p) => ({
      data: db.issues.filter(
        (i) =>
          (p.state === 'all' || i.state === p.state) &&
          (!p.labels || hasLabel(i, p.labels)) &&
          (!p.since || new Date(i.updated_at) >= new Date(p.since)),
      ),
    }),
    create: async (p) => {
      if (p.assignees?.includes('nobody'))
        throw Object.assign(new Error('Validation Failed'), { status: 422 })
      const issue = {
        number: ++next,
        title: p.title,
        body: p.body,
        state: 'open',
        labels: (p.labels ?? []).map((name) => ({ name })),
        assignees: (p.assignees ?? []).map((login) => ({ login })),
        milestone: p.milestone,
        updated_at: new Date().toISOString(),
      }
      db.issues.push(issue)
      return { data: issue }
    },
    update: async (p) => {
      const issue = db.issues.find((i) => i.number === p.issue_number)
      Object.assign(issue, { state: p.state })
      return { data: issue }
    },
    addLabels: async (p) => {
      db.added = p.labels
      return { data: [] }
    },
  }
  const pulls = {
    list: async () => ({ data: db.pulls }),
    listFiles: async (p) => ({
      data: (db.files[p.pull_number] ?? []).map((filename) => ({ filename })),
    }),
  }
  const logs = []
  const summary = {
    addHeading: () => summary,
    addList: () => summary,
    write: async () => summary,
  }
  const core = {
    summary,
    info: (m) => logs.push('info ' + m),
    warning: (m) => logs.push('warning ' + m),
    error: (m) => logs.push('error ' + m),
    setFailed: (m) => logs.push('failed ' + m),
  }
  const github = { rest: { issues, pulls }, paginate: async (fn, p) => (await fn(p)).data }
  return {
    db,
    logs,
    github,
    core,
    context: { repo: { owner: 'group', repo: 'studydock' }, payload: {} },
  }
}

describe('初始化任务', () => {
  it('创建标签、里程碑和 30 个任务，重复运行不会重复创建', async () => {
    const gh = fakeGitHub()
    const first = await setup({
      ...gh,
      dataFile,
      members: { 1: 'leader', 2: '@zhang', 3: 'nobody' },
    })
    expect(first.labels).toHaveLength(11)
    expect(first.milestones).toHaveLength(5)
    expect(first.issues).toHaveLength(30)
    expect(first.warnings).toHaveLength(5)
    const s02 = gh.db.issues.find((i) => i.title.startsWith('S-02 '))
    expect(s02.assignees).toEqual([{ login: 'leader' }])
    expect(s02.labels.map((l) => l.name)).toEqual(['shell', 'P0', '优化任务'])
    expect(gh.db.milestones.find((m) => m.number === s02.milestone).title).toBe('M1 第 1 周 · 开工')
    expect(gh.db.issues.find((i) => i.title.startsWith('T-02 ')).assignees).toEqual([
      { login: 'zhang' },
    ])
    expect(gh.db.issues.find((i) => i.title.startsWith('R-01 ')).assignees).toEqual([])
    const again = await setup({ ...gh, dataFile })
    expect(again.issues).toHaveLength(0)
    expect(again.skipped).toHaveLength(30)
  })
})

describe('PR 规范', () => {
  it('未填写的模板要求补上 issue 编号和 AI 工具', () => {
    const r = check.checkPr({
      title: 'refactor(reader): 拆出工具栏',
      body: template,
      branch: 'feat/courseware-li',
    })
    expect(r.errors).toHaveLength(2)
  })
  it('填写完整的 PR 通过，并识别模块', () => {
    const r = check.checkPr({
      title: 'refactor(reader): 拆出工具栏',
      body: filled,
      branch: 'feat/courseware-li',
      files: ['web-project/src/courseware/views/ReaderView.vue', 'web-project/package.json'],
    })
    expect(r).toEqual({ errors: [], warnings: [], modules: ['courseware'] })
  })
  it('标题不合格报错，未关联任务、分支名和跨模块只提醒', () => {
    const r = check.checkPr({
      title: '修改阅读器',
      body: filled.replace('Closes #12', '无'),
      branch: 'li-dev',
      files: ['web-project/src/courseware/a.ts', 'harmony-project/b.ets'],
    })
    expect(r.errors).toHaveLength(1)
    expect(r.warnings).toHaveLength(3)
  })
  it('自动给 PR 打模块标签，跨模块时加“跨模块”', async () => {
    const gh = fakeGitHub()
    gh.db.files[7] = [
      'web-project/src/timeline/views/HomeView.vue',
      'web-project/src/shell/styles/base.css',
    ]
    gh.context.payload.pull_request = {
      number: 7,
      title: 'style(home): 统一断点',
      body: filled,
      head: { ref: 'feat/timeline-wang' },
    }
    await check(gh)
    expect(gh.db.added).toEqual(['timeline', 'shell', '跨模块'])
    expect(gh.logs.some((l) => l.startsWith('failed'))).toBe(false)
  })
})

describe('开发周报', () => {
  it('只统计过去 7 天，按模块列出 PR 和 AI 工具，并关闭上一期', async () => {
    const gh = fakeGitHub()
    await setup({ ...gh, dataFile })
    const t02 = gh.db.issues.find((i) => i.title.startsWith('T-02 '))
    Object.assign(t02, {
      state: 'closed',
      closed_at: '2026-12-03T08:00:00Z',
      updated_at: '2026-12-03T08:00:00Z',
    })
    gh.db.pulls.push(
      {
        number: 31,
        title: 'fix(focus): 暂停后立即保存',
        user: { login: 'zhang' },
        merged_at: '2026-12-03T07:00:00Z',
        labels: [{ name: 'timeline' }],
        body: filled,
      },
      {
        number: 20,
        title: '上周的',
        user: { login: 'x' },
        merged_at: '2026-11-28T07:00:00Z',
        labels: [],
      },
    )
    const old = (await gh.github.rest.issues.create({ title: '开发周报 旧', labels: ['周报'] }))
      .data
    const report = await weekly({ ...gh, now: new Date('2026-12-07T01:00:00Z') })
    expect(report.title).toBe('开发周报 11/30–12/7')
    expect(report.body).toContain('#31 fix(focus): 暂停后立即保存（@zhang，AI：Trae）')
    expect(report.body).toContain(`#${t02.number} T-02`)
    expect(report.body).not.toContain('#20')
    expect(old.state).toBe('closed')
  })
})
