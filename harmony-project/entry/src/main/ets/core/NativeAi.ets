// 校验 AI 返回数据，并在编辑连接时保留未展示的服务商和学习偏好。
import { AiSettings } from '../model/Models'
import { aiEndpoint } from './NativeStudy'

interface ModelItem { id: string }
interface ModelBody { data: ModelItem[] }
interface ReplyMessage { content: string }
interface ReplyChoice { message: ReplyMessage }
interface ReplyBody { choices: ReplyChoice[] }

export interface AiConnectionDraft {
  baseUrl: string
  model: string
  apiKey: string
  grade: string
  major: string
}

export function settingsForDraft(original: AiSettings, draft: AiConnectionDraft): AiSettings {
  const next = JSON.parse(JSON.stringify(original)) as AiSettings
  const base = aiEndpoint(draft.baseUrl, '')
  const model = draft.model.trim()
  const key = draft.apiKey.trim()
  if (next.baseUrl !== base || next.model !== model || next.apiKey !== key) next.verifiedAt = 0
  next.useMock = false
  next.connectMode = 'direct'
  next.preset = '自定义'
  next.baseUrl = base
  next.model = model
  next.apiKey = key
  next.prefs.grade = draft.grade.trim()
  next.prefs.major = draft.major.trim()
  return next
}

export function parseModelList(text: string): string[] {
  let body: ModelBody
  try { body = JSON.parse(text) as ModelBody }
  catch { throw new Error('模型列表不是有效 JSON，请核对服务地址') }
  if (!body || !Array.isArray(body.data)) throw new Error('模型列表格式不符合 OpenAI 接口')
  const models: string[] = []
  body.data.forEach(row => {
    if (row && typeof row.id === 'string' && row.id.trim() && !models.includes(row.id)) models.push(row.id)
  })
  if (!models.length) throw new Error('服务没有返回可用模型，请核对服务配置')
  return models
}

export function parseAiReply(text: string): string {
  let body: ReplyBody
  try { body = JSON.parse(text) as ReplyBody }
  catch { throw new Error('服务返回的回答不是有效 JSON，请核对服务地址') }
  if (!body || !Array.isArray(body.choices)) throw new Error('服务没有返回回答内容')
  const content = body.choices[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) throw new Error('服务没有返回回答内容')
  return content
}
