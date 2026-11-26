// 将可发送的上下文拆成可逐项取消的材料，同时限制长度。
import type { AiPreferences } from '../../shell/types/models'
export interface AiPayload {
  courseId?: string
  id?: string
  title?: string
  content?: string
  code?: string
  language?: string
  page?: number
  fileId?: string
  text?: string
  neighbors?: string[]
  readPages?: (signal: AbortSignal) => AsyncIterable<string>
}
export interface ContextItem {
  label: string
  text: string
}
function cut(text: string, max: number) {
  return text.length > max ? text.slice(0, max) + '\n【已截断】' : text
}
export function buildContext(
  kind: string,
  payload: AiPayload,
  _prefs?: AiPreferences,
): ContextItem[] {
  if (kind === 'slide')
    return [
      { label: '当前页 · ' + (payload.page ?? 1), text: cut(payload.text ?? '', 3000) },
      ...(payload.neighbors ?? []).map((title) => ({ label: '邻页标题', text: cut(title, 180) })),
    ]
  if (kind === 'code') {
    const lines = (payload.code ?? '').split('\n')
    return [
      {
        label: payload.title || '代码片段',
        text: lines.slice(0, 300).join('\n') + (lines.length > 300 ? '\n【已截断】' : ''),
      },
    ]
  }
  if (kind === 'note')
    return [{ label: payload.title || '当前笔记', text: cut(payload.content ?? '', 6000) }]
  return []
}
export async function summarizeLongText(
  pages: AsyncIterable<string>,
  summarize: (content: string) => Promise<string>,
  progress: (done: number) => void,
  signal: AbortSignal,
) {
  const summaries: string[] = []
  let buffer = ''
  async function flush(chunk: string) {
    signal.throwIfAborted()
    summaries.push(await summarize(chunk))
    progress(summaries.length)
  }
  for await (const page of pages) {
    signal.throwIfAborted()
    buffer += page + '\n'
    while (buffer.length >= 6000) {
      await flush(buffer.slice(0, 6000))
      buffer = buffer.slice(6000)
    }
  }
  if (buffer.trim()) await flush(buffer)
  if (!summaries.length) throw new Error('课件中没有可提取的文字。')
  let layer = summaries
  while (layer.length > 1) {
    const next: string[] = []
    for (let i = 0; i < layer.length; i += 2) {
      signal.throwIfAborted()
      next.push(
        await summarize(
          layer
            .slice(i, i + 2)
            .map((s) => cut(s, 2950))
            .join('\n'),
        ),
      )
    }
    layer = next
  }
  return layer[0]
}
