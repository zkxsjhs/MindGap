// 校验快照，再用初始配置补齐历史字段。列表项缺失必填字段时拒绝整份快照。
import type { ChatMessage, Conversation, TimerState, NoteAnchor } from '../types/models'

type Fields = Record<string, unknown>
const timerExtras = { courseId: '', fileId: '', plannedMinutes: 0 } satisfies Partial<TimerState>
const anchor = { fileId: '', page: 1 } satisfies NoteAnchor
const optionalFields: Record<string, Fields> = {
  timerState: timerExtras,
  'sessions[]': { courseId: '', fileId: '' },
  'notes[]': { courseId: '', anchor },
  'files[]': { courseId: '' },
  'snippets[]': { courseId: '' },
  'conversations[].messages[]': { error: '' },
}
// 初始会话列表为空，仍须知道每条会话和消息的数据形状。
const message = { id: '', role: '', content: '', createdAt: 0 } satisfies ChatMessage
const conversation = { id: '', title: '', messages: [message], updatedAt: 0 } satisfies Conversation
const emptyArraySamples: Record<string, unknown> = { conversations: conversation }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function restoreField(value: unknown, sample: unknown, path: string, inList: boolean): unknown {
  if (Array.isArray(sample) && Array.isArray(value)) {
    const itemSample: unknown = sample[0] ?? emptyArraySamples[path]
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
    if (Object.hasOwn(input, key)) result[key] = restoreField(input[key], sample, child, inList)
    else if (!Object.hasOwn(optional, key)) {
      if (inList) throw new Error('快照列表项缺少字段：' + child)
      result[key] = structuredClone(sample)
    }
  }
  return result
}

export function unpack(raw: string, initial: Fields): Fields {
  const saved: unknown = JSON.parse(raw)
  if (!isRecord(saved)) throw new Error('快照形状错误')
  if (saved.version !== undefined && saved.version !== 1) throw new Error('快照版本不兼容')
  const data = saved.version === 1 ? saved.data : saved
  if (!isRecord(data)) throw new Error('快照内容错误')
  return restoreObject(data, initial, '', false)
}
