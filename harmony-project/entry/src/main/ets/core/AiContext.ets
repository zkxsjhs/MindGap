// 生成可勾选的材料项，整份课件逐页读入、分块总结并逐层合并。
import { AiPreferences } from '../model/Models'

export interface AiPayload {
  title?: string
  text?: string
  content?: string
  code?: string
  page?: number
  neighbors?: string[]
}
export interface ContextItem { label: string; text: string }
export interface SummaryWork {
  count: number
  readPage: (page: number) => Promise<string>
  summarize: (chunk: string) => Promise<string>
  progress: (done: number) => void
  cancelled: () => boolean
}

function cut(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '\n【已截断】' : text
}

export function buildContext(kind: string, payload: AiPayload, prefs?: AiPreferences): ContextItem[] {
  const items: ContextItem[] = []
  if (kind === 'slide') {
    items.push({label: '当前页 · ' + (payload.page ?? 1), text: cut(payload.text ?? '', 3000)})
    for (const title of payload.neighbors ?? []) items.push({label: '邻页标题', text: cut(title, 180)})
  } else if (kind === 'note') {
    items.push({label: payload.title || '当前笔记', text: cut(payload.content ?? '', 6000)})
  } else if (kind === 'code') {
    const lines = (payload.code ?? '').split('\n')
    items.push({label: payload.title || '代码片段',
      text: lines.slice(0, 300).join('\n') + (lines.length > 300 ? '\n【已截断】' : '')})
  }
  return items
}

function check(work: SummaryWork): void {
  if (work.cancelled()) throw new Error('已取消总结')
}

async function addChunk(work: SummaryWork, text: string, summaries: string[]): Promise<void> {
  check(work)
  const result = await work.summarize(text)
  check(work)
  summaries.push(result)
  work.progress(summaries.length)
}

export async function summarizeLongText(work: SummaryWork): Promise<string> {
  let layer: string[] = []
  let buffer = ''
  for (let page = 1; page <= work.count; page++) {
    check(work)
    buffer += (await work.readPage(page)) + '\n'
    while (buffer.length >= 6000) {
      await addChunk(work, buffer.slice(0, 6000), layer)
      buffer = buffer.slice(6000)
    }
  }
  if (buffer.trim()) await addChunk(work, buffer, layer)
  if (layer.length === 0) throw new Error('课件中没有可提取的文字。')
  while (layer.length > 1) {
    const merged: string[] = []
    for (let i = 0; i < layer.length; i += 2) {
      check(work)
      const parts = layer.slice(i, i + 2).map<string>((s: string) => cut(s, 2950))
      merged.push(await work.summarize(parts.join('\n')))
    }
    layer = merged
  }
  check(work)
  return layer[0]
}
