// 校验快照，再用初始配置补齐历史字段。列表项缺失必填字段时拒绝整份快照。
// 初始数据里的列表都是空数组，因此每种列表项的数据形状在这里单独声明。
import type {
  AiProfile,
  ChatMessage,
  Conversation,
  Course,
  CourseSession,
  FocusSession,
  Note,
  NoteAnchor,
  PeriodTime,
  Snippet,
  StudyFile,
  TimerState,
} from '../types/models'

type Fields = Record<string, unknown>

export const SNAPSHOT_VERSION = 2

const anchor = { fileId: '', page: 1 } satisfies NoteAnchor
const period = { index: 1, start: '', end: '' } satisfies PeriodTime
const session = { dayOfWeek: 1, startPeriod: 1, endPeriod: 1, weeks: [1] } satisfies CourseSession
const course = {
  id: '',
  name: '',
  teacher: '',
  location: '',
  color: '',
  sessions: [session],
  createdAt: 0,
  updatedAt: 0,
} satisfies Course
const focus = {
  id: '',
  title: '',
  plannedMinutes: 0,
  actualSeconds: 0,
  startedAt: 0,
  endedAt: 0,
  status: '',
} satisfies FocusSession
const file = {
  id: '',
  name: '',
  type: '',
  size: 0,
  pageCount: 0,
  lastPage: 1,
  lastOpenedAt: 0,
  createdAt: 0,
} satisfies StudyFile
const note = {
  id: '',
  title: '',
  content: '',
  tags: [''],
  createdAt: 0,
  updatedAt: 0,
} satisfies Note
const snippet = {
  id: '',
  title: '',
  language: '',
  code: '',
  description: '',
  tags: [''],
  starred: false,
  useCount: 0,
  createdAt: 0,
  updatedAt: 0,
} satisfies Snippet
const message = { id: '', role: '', content: '', createdAt: 0 } satisfies ChatMessage
const conversation = { id: '', title: '', messages: [message], updatedAt: 0 } satisfies Conversation
const profile = { preset: '', baseUrl: '', model: '', apiKey: '' } satisfies AiProfile

// 列表路径 → 列表项样例。路径由「根字段名 + [] + 子字段名」组成。
const listSamples: Record<string, unknown> = {
  'semester.periods': period,
  courses: course,
  'courses[].sessions': session,
  'courses[].sessions[].weeks': 1,
  sessions: focus,
  files: file,
  notes: note,
  'notes[].tags': '',
  snippets: snippet,
  'snippets[].tags': '',
  conversations: conversation,
  'conversations[].messages': message,
  'ai.profiles': profile,
}

const timerExtras = { courseId: '', fileId: '', plannedMinutes: 0 } satisfies Partial<TimerState>
// 可以缺省的字段：存在时校验类型，缺失时保持缺失。
const optionalFields: Record<string, Fields> = {
  timerState: timerExtras,
  'sessions[]': { courseId: '', fileId: '' },
  'notes[]': { courseId: '', anchor, pinned: false },
  'files[]': { courseId: '' },
  'snippets[]': { courseId: '' },
  'conversations[].messages[]': { error: '' },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function restoreField(value: unknown, sample: unknown, path: string, inList: boolean): unknown {
  if (Array.isArray(sample) && Array.isArray(value)) {
    const itemSample: unknown = listSamples[path] ?? sample[0]
    if (itemSample === undefined) throw new Error('快照列表缺少数据形状：' + path)
    return value.map((item) => restoreField(item, itemSample, path + '[]', true))
  }
  if (isRecord(sample) && isRecord(value)) return restoreObject(value, sample, path, inList)
  if (typeof sample === 'number' && typeof value === 'number' && Number.isFinite(value))
    return value
  if (typeof sample === 'string' && typeof value === 'string') return value
  if (typeof sample === 'boolean' && typeof value === 'boolean') return value
  throw new Error('快照字段类型错误：' + path)
}

function restoreObject(input: Fields, defaults: Fields, path: string, inList: boolean): Fields {
  const optional = optionalFields[path] ?? {}
  const result: Fields = {}
  for (const [key, sample] of Object.entries({ ...defaults, ...optional })) {
    const child = path ? path + '.' + key : key
    if (Object.hasOwn(input, key) && input[key] !== undefined)
      result[key] = restoreField(input[key], sample, child, inList)
    else if (!Object.hasOwn(optional, key)) {
      if (inList) throw new Error('快照列表项缺少字段：' + child)
      result[key] = structuredClone(sample)
    }
  }
  return result
}

export interface RawSnapshot {
  version: number
  data: Fields
}

// 读取原始快照：返回版本号和未经补齐的数据，迁移在补齐之前进行。没有版本号的旧快照视为 0。
export function readSnapshot(raw: string): RawSnapshot {
  const saved: unknown = JSON.parse(raw)
  if (!isRecord(saved)) throw new Error('快照形状错误')
  const version = saved.version === undefined ? 0 : saved.version
  if (version !== 0 && version !== 1 && version !== SNAPSHOT_VERSION)
    throw new Error('快照版本不兼容')
  const data = version === 0 ? saved : saved.data
  if (!isRecord(data)) throw new Error('快照内容错误')
  return { version: version as number, data }
}

export function restore(data: Fields, initial: Fields): Fields {
  return restoreObject(data, initial, '', false)
}

export function unpack(raw: string, initial: Fields): Fields {
  return restore(readSnapshot(raw).data, initial)
}
