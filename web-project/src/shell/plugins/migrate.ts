// 快照迁移：读取版本号低于 SNAPSHOT_VERSION 的快照时，在补齐字段之前先经过这里。
// 版本 1 → 2：MindGap 最早的版本首次打开时写入了一套演示课程和资料。这里只移除那些演示记录，
// 用户自己添加的课程、笔记、代码和课件保持原样；指向已移除课程的关联改为「未关联」。
// 多用户以后，第一个新建的用户会接管这些旧数据，读取时同样经过这里。
// 以后改了会被保存的数据结构，就在这里按 storeId 和版本号写转换，并把 SNAPSHOT_VERSION 加一。
import { legacyDemoIds, legacySemesterStart } from '../services/legacyDemo'
import { SNAPSHOT_VERSION } from './snapshot'

type Fields = Record<string, unknown>

function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function withoutDemo(list: unknown): unknown {
  if (!Array.isArray(list)) return list
  return list
    .filter((item) => !(isRecord(item) && legacyDemoIds.has(String(item.id))))
    .map((item) => {
      if (!isRecord(item)) return item
      const next = { ...item }
      if (typeof next.courseId === 'string' && legacyDemoIds.has(next.courseId))
        delete next.courseId
      if (isRecord(next.anchor) && legacyDemoIds.has(String(next.anchor.fileId))) delete next.anchor
      return next
    })
}

export function migrate(storeId: string, version: number, input: Fields): Fields {
  if (version >= SNAPSHOT_VERSION) return input
  const data: Fields = { ...input }
  for (const key of ['courses', 'sessions', 'files', 'notes', 'snippets', 'conversations'])
    if (key in data) data[key] = withoutDemo(data[key])
  if (storeId === 'schedule') {
    // 旧版本没有「学期已确认」的概念；沿用演示学期的用户需要重新确认开学日期。
    const semester = data.semester
    const start = isRecord(semester) ? semester.startDate : undefined
    data.configured = typeof start === 'string' && start !== '' && start !== legacySemesterStart
  }
  if (storeId === 'timer' && isRecord(data.timerState)) {
    const state = { ...data.timerState }
    if (typeof state.courseId === 'string' && legacyDemoIds.has(state.courseId))
      delete state.courseId
    if (typeof state.fileId === 'string' && legacyDemoIds.has(state.fileId)) delete state.fileId
    data.timerState = state
  }
  if (storeId === 'settings' && isRecord(data.ai)) {
    const ai: Fields = { ...data.ai }
    // 旧版默认开启演示用的 Mock；升级后由用户自己连接 AI。
    if (ai.useMock === true && !ai.apiKey) ai.useMock = false
    if (ai.connectMode === 'devProxy') ai.connectMode = 'auto'
    data.ai = ai
  }
  return data
}
