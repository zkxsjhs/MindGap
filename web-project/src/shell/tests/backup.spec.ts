// @vitest-environment jsdom
// 备份文件的识别与统计：恢复前先给用户看清楚会写入什么。
import { expect, it } from 'vitest'
import { inspectBackup, summarize } from '../services/backup'

it('拒绝非 JSON 和不是 MindGap 导出的文件', () => {
  expect(() => inspectBackup('不是 JSON')).toThrow('有效的 JSON')
  expect(() => inspectBackup('{"app":"other","stores":{}}')).toThrow('不是 MindGap 导出的备份')
})

it('统计备份里的课程、笔记、代码、课件和专注记录', () => {
  const backup = inspectBackup(
    JSON.stringify({
      app: 'mindgap',
      version: 2,
      exportedAt: 1,
      stores: {
        schedule: { courses: [{}, {}] },
        notes: { notes: [{}] },
        snippets: { snippets: [] },
        timer: { sessions: [{}, {}, {}] },
      },
    }),
  )
  expect(summarize(backup)).toEqual({ courses: 2, notes: 1, snippets: 0, files: 0, sessions: 3 })
})
