// 兼容服务共享请求格式，取消、超时和有限重试覆盖读取响应正文的全过程。
import type { AiSettings } from '../types/models'
import type { AiProvider, RequestData } from './provider'
import { delay } from './provider'
import { extractJson, textField } from '../core/validate'
import { endpoint, proxyError } from './endpoint'
function statusMessage(code: number) {
  return (
    (
      {
        401: 'Key 无效',
        402: '余额或权限不足',
        403: '余额或权限不足',
        429: '请求太频繁',
      } as Record<number, string>
    )[code] || 'AI 服务请求失败（' + code + '）'
  )
}
interface Reply {
  choices?: { message?: { content?: string }; delta?: { content?: string } }[]
}
async function streamText(response: Response, onToken: (text: string) => void) {
  if (!response.body) throw new Error('AI 没有返回文本流。')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = '',
    result = ''
  function line(input: string) {
    if (!input.startsWith('data:')) return
    const raw = input.slice(5).trim()
    if (!raw || raw === '[DONE]') return
    const packet = JSON.parse(raw) as Reply
    const token = packet.choices?.[0]?.delta?.content
    if (typeof token === 'string') {
      result += token
      onToken(token)
    }
  }
  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      pending += chunk.value
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      lines.forEach(line)
    }
    line(pending)
  } finally {
    reader.releaseLock()
  }
  if (!result.trim()) throw new Error('AI 返回格式错误，未收到正文。')
  return result
}
export class OpenAICompatibleProvider implements AiProvider {
  constructor(private cfg: AiSettings) {}
  private post(base: string, r: RequestData, signal: AbortSignal, stream: boolean) {
    return fetch(base + '/chat/completions', {
      method: 'POST',
      signal,
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.cfg.apiKey },
      body: JSON.stringify({
        model: this.cfg.model,
        temperature: this.cfg.temperature,
        messages: r.messages,
        stream,
      }),
    })
  }
  async request(r: RequestData, onToken?: (text: string) => void) {
    const cfg = this.cfg
    const proxied = cfg.connectMode === 'devProxy'
    const base = proxied ? '/ai-api' : endpoint(cfg.baseUrl)
    if (!base) throw new Error('请填写有效的 HTTPS 模型服务地址。')
    if (!cfg.model.trim() || !cfg.apiKey.trim()) throw new Error('请先在设置中填写模型名和 Key。')
    if (cfg.connectMode === 'devProxy' && !import.meta.env.DEV)
      throw new Error('开发代理仅在本地开发服务可用，请选择直连或 Mock。')
    const mismatch = proxied && proxyError(cfg.baseUrl, import.meta.env.STUDY_PROXY_TARGET)
    if (mismatch) throw new Error(mismatch)
    const timeout = new AbortController()
    const cancel = () => timeout.abort(r.signal.reason)
    r.signal.throwIfAborted()
    r.signal.addEventListener('abort', cancel, { once: true })
    const handle = setTimeout(() => timeout.abort(new Error('请求超过 30 秒，请重试。')), 30000)
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await this.post(base, r, timeout.signal, Boolean(onToken))
        if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
          await response.body?.cancel()
          await delay(600, timeout.signal)
          continue
        }
        if (!response.ok) throw new Error(statusMessage(response.status))
        if (onToken) return await streamText(response, onToken)
        const value = (await response.json()) as Reply
        return textField(value.choices?.[0]?.message, 'content')
      }
      throw new Error('AI 请求重试失败。')
    } catch (error) {
      if (timeout.signal.aborted) throw timeout.signal.reason
      if (error instanceof TypeError)
        throw new Error('网络或跨域请求失败，请检查地址、开发代理或切换到 Mock。')
      if (error instanceof SyntaxError) throw new Error('AI 返回格式错误，请检查模型接口。')
      throw error
    } finally {
      clearTimeout(handle)
      r.signal.removeEventListener('abort', cancel)
    }
  }
  chat(r: RequestData) {
    return this.request(r)
  }
  chatStream(r: RequestData, cb: (text: string) => void) {
    return this.request(r, cb)
  }
  async chatJson(r: RequestData) {
    return extractJson(await this.chat(r))
  }
}
