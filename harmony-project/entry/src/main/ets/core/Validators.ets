// 对模型输出先取完整 JSON，再按具体任务验证字符串字段。
import { Snippet, StudyFile } from '../model/Models'

export function referenceLabel(kind: string, id: string, page: number,
  files: StudyFile[], snippets: Snippet[]): string {
  if (kind === 'snippet') return snippets.find(item => item.id === id)?.title ?? '已失效'
  const file = files.find(item => item.id === id)
  if (!file || page < 1 || page > file.pageCount) return '已失效'
  return file.name + ' · 第 ' + page + ' 页'
}

export interface AiResult {
  title?: string
  content?: string
  code?: string
  text?: string
  name?: string
  notes?: string[]
}

function readJson(raw: string): AiResult | AiResult[] {
  const value = JSON.parse(raw) as AiResult | AiResult[] | null
  if (value === null || typeof value !== 'object') throw new Error('AI 返回格式错误：需要对象或数组')
  return value
}

function firstStructure(text: string): string {
  const start = text.search(new RegExp('[\\[{]'))
  if (start < 0) return ''
  let depth = 0
  let quoted = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const ch = text.charAt(i)
    if (quoted) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') quoted = false
      continue
    }
    if (ch === '"') quoted = true
    if (ch === '{' || ch === '[') depth++
    if (ch === '}' || ch === ']') depth--
    if (depth === 0) return text.slice(start, i + 1)
  }
  return ''
}

export function extractJson(text: string): AiResult | AiResult[] {
  try {
    return readJson(text)
  } catch {
    const candidate = firstStructure(text)
    if (candidate.length > 0) {
      try { return readJson(candidate) }
      catch { throw new Error('AI 返回格式错误，JSON 结构不完整。') }
    }
    throw new Error('AI 返回格式错误，请重试或调整模型。')
  }
}

export function textField(result: AiResult, field: string): string {
  let value: string | undefined = undefined
  if (field === 'title') value = result.title
  else if (field === 'content') value = result.content
  else if (field === 'text') value = result.text
  else if (field === 'code') value = result.code
  if (typeof value !== 'string' || !value.trim()) throw new Error('AI 返回缺少有效字段 ' + field)
  return value
}
