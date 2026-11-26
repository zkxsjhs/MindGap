// 把生成与写入分开，预览保留因长度上限而未发给模型的原文。
import type { AiProvider, RequestData } from './provider'
import type { AiPreferences } from '../../shell/types/models'
import { prompt } from './prompts'
import { summarizeLongText, type AiPayload } from '../core/ai-context'
import { textField } from '../core/extractJson'
export interface Draft {
  task: string
  title: string
  body: string
}
interface Options {
  payload: AiPayload
  prefs: AiPreferences
  question: string
  includeDeck: boolean
  onToken: (text: string) => void
  onProgress: (count: number) => void
}
export const writesSource = (task: string) =>
  ['polishNote', 'commentCode', 'parseTimetable'].includes(task)
export function prepareDraft(task: string, value: unknown, payload: AiPayload): Draft {
  if (task === 'parseTimetable') return { task, title: '', body: textField(value, 'text') }
  if (task === 'commentCode') {
    const tail = (payload.code ?? '').split('\n').slice(300)
    return {
      task,
      title: '',
      body:
        textField(value, 'code').replace(/\n?【已截断】\s*$/, '') +
        (tail.length ? '\n' + tail.join('\n') : ''),
    }
  }
  const tail = task === 'polishNote' ? (payload.content ?? '').slice(6000) : ''
  return {
    task,
    title: textField(value, 'title'),
    body: textField(value, 'content').replace(/\n?【已截断】\s*$/, '') + tail,
  }
}
export async function execute(
  provider: AiProvider,
  request: RequestData,
  opts: Options,
): Promise<{ answer: string; draft?: Draft }> {
  const { task, signal } = request
  if (task === 'summarizeDeck' && opts.includeDeck && opts.payload.readPages) {
    const summarize = (chunk: string) =>
      provider.chat({ ...request, messages: prompt(task, opts.question, [chunk], opts.prefs) })
    const answer = await summarizeLongText(
      opts.payload.readPages(signal),
      summarize,
      opts.onProgress,
      signal,
    )
    return { answer }
  }
  if (task === 'slideToNote' || writesSource(task)) {
    const draft = prepareDraft(task, await provider.chatJson(request), opts.payload)
    return { draft, answer: '草稿已生成，请核对后保存。' }
  }
  return { answer: await provider.chatStream(request, opts.onToken) }
}
