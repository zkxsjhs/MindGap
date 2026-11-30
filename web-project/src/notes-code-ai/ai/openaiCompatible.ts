// 兼容服务共享请求格式，取消、超时和有限重试覆盖读取响应正文的全过程。
// 请求可以直连服务商，也可以经 MindGap 本机代理转发（避开浏览器跨域限制）。
import type { AiSettings } from '../../shell/types/models'
import type { AiProvider, RequestData } from './provider'
import { delay } from './provider'
import { extractJson, textField } from '../core/extractJson'
import { endpoint, isLocalUrl } from './endpoint'

const PROXY_PREFIX = '__mindgap/'

let proxyProbe: Promise<boolean> | undefined

// 只有用「1-启动MindGap」或「2-开发模式」打开时才有本机代理；静态部署（如 GitHub Pages）没有。
export function localProxyAvailable(): Promise<boolean> {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol))
    return Promise.resolve(false)
  proxyProbe ??= (async () => {
    try {
      const response = await fetch(import.meta.env.BASE_URL + PROXY_PREFIX + 'ping', {
        signal: AbortSignal.timeout(1500),
        cache: 'no-store',
      })
      if (!response.ok) return false
      const body = (await response.json()) as { app?: string }
      return body.app === 'mindgap'
    } catch {
      return false
    }
  })()
  return proxyProbe
}

export function resetProxyProbe() {
  proxyProbe = undefined
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message)
  }
}

function statusMessage(code: number, detail: string) {
  const known: Record<number, string> = {
    400: '请求被服务拒绝，请检查模型名称是否正确',
    401: 'API Key 无效或已过期，请到服务商控制台重新复制',
    402: '账户余额不足，请到服务商控制台充值',
    403: '没有调用该模型的权限，或余额不足',
    404: '找不到接口或模型，请检查服务地址和模型名称',
    413: '发送的内容太长，请减少附带材料',
    429: '请求太频繁或额度已用完，请稍后再试',
  }
  const base =
    known[code] ||
    (code >= 500
      ? '模型服务暂时不可用（' + code + '），请稍后重试'
      : 'AI 服务请求失败（' + code + '）')
  return detail ? base + '。服务返回：' + detail.slice(0, 160) : base
}

async function errorDetail(response: Response) {
  try {
    const text = await response.text()
    try {
      const body = JSON.parse(text) as { error?: { message?: string } | string; message?: string }
      if (typeof body.error === 'string') return body.error
      return body.error?.message || body.message || ''
    } catch {
      return text.replace(/<[^>]+>/g, ' ').trim()
    }
  } catch {
    return ''
  }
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
    if (typeof token === 'string' && token) {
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

export type Route = 'direct' | 'local'

export async function chooseRoute(cfg: AiSettings): Promise<Route> {
  if (cfg.connectMode === 'direct') return 'direct'
  if (cfg.connectMode === 'local') return 'local'
  return (await localProxyAvailable()) ? 'local' : 'direct'
}

export function validateConfig(cfg: AiSettings): string {
  if (!endpoint(cfg.baseUrl))
    return '服务地址需要是 https:// 开头的完整地址（本机模型可用 http://localhost）。'
  if (!cfg.model.trim()) return '请填写模型名称。'
  if (!cfg.apiKey.trim() && !isLocalUrl(cfg.baseUrl)) return '请填写 API Key。'
  return ''
}

// 发出一次原始请求。op：chat 对应 /chat/completions，models 对应 /models。
export async function send(
  cfg: AiSettings,
  op: 'chat' | 'models',
  signal: AbortSignal,
  body?: unknown,
): Promise<{ response: Response; route: Route }> {
  const base = endpoint(cfg.baseUrl)
  if (!base) throw new AiRequestError('服务地址无效，请在设置中检查。')
  const route = await chooseRoute(cfg)
  const headers: Record<string, string> = { Accept: 'application/json, text/event-stream' }
  if (cfg.apiKey.trim()) headers.Authorization = 'Bearer ' + cfg.apiKey.trim()
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let url = base + (op === 'chat' ? '/chat/completions' : '/models')
  if (route === 'local') {
    url = import.meta.env.BASE_URL + PROXY_PREFIX + 'ai/' + op
    headers['X-MindGap'] = '1'
    headers['X-MindGap-Target'] = base
  }
  try {
    const response = await fetch(url, {
      method: op === 'chat' ? 'POST' : 'GET',
      signal,
      redirect: 'error',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { response, route }
  } catch (error) {
    if (signal.aborted) throw signal.reason
    if (error instanceof TypeError)
      throw new AiRequestError(
        route === 'local'
          ? '本机代理没有响应，请确认 MindGap 启动窗口仍然开着。'
          : '浏览器无法直接访问这个服务（多半是跨域限制或网络问题）。请用「1-启动MindGap」或「2-开发模式」打开 MindGap，它们自带本机转发；或者检查网络后重试。',
      )
    throw error
  }
}

export class OpenAICompatibleProvider implements AiProvider {
  constructor(private cfg: AiSettings) {}

  async request(r: RequestData, onToken?: (text: string) => void) {
    const invalid = validateConfig(this.cfg)
    if (invalid) throw new AiRequestError(invalid)
    const timeout = new AbortController()
    const cancel = () => timeout.abort(r.signal.reason)
    r.signal.throwIfAborted()
    r.signal.addEventListener('abort', cancel, { once: true })
    const handle = setTimeout(
      () => timeout.abort(new AiRequestError('等待超过 60 秒没有完成，请重试或换用更快的模型。')),
      60000,
    )
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const { response } = await send(this.cfg, 'chat', timeout.signal, {
          model: this.cfg.model.trim(),
          temperature: this.cfg.temperature,
          messages: r.messages,
          stream: Boolean(onToken),
          ...(r.maxTokens ? { max_tokens: r.maxTokens } : {}),
        })
        if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
          await response.body?.cancel()
          await delay(600, timeout.signal)
          continue
        }
        if (!response.ok)
          throw new AiRequestError(
            statusMessage(response.status, await errorDetail(response)),
            response.status,
          )
        const type = response.headers.get('content-type') ?? ''
        if (onToken && !type.includes('application/json'))
          return await streamText(response, onToken)
        const value = (await response.json()) as Reply
        const text = textField(value.choices?.[0]?.message, 'content')
        onToken?.(text)
        return text
      }
      throw new AiRequestError('AI 服务繁忙，重试后仍未成功，请稍后再试。')
    } catch (error) {
      if (timeout.signal.aborted) throw timeout.signal.reason
      if (error instanceof SyntaxError)
        throw new AiRequestError('AI 返回的内容格式不对，请检查服务地址是否为 OpenAI 兼容接口。')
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

export interface ConnectionResult {
  ms: number
  reply: string
  route: Route
}

// 发一条很短的消息，确认地址、密钥和模型都可用。
export async function testConnection(
  cfg: AiSettings,
  signal: AbortSignal,
): Promise<ConnectionResult> {
  const started = performance.now()
  const provider = new OpenAICompatibleProvider(cfg)
  const route = await chooseRoute(cfg)
  const reply = await provider.chat({
    task: 'chat',
    messages: [{ role: 'user', content: '这是一次连接测试，请只回复：连接成功' }],
    signal,
    maxTokens: 16,
  })
  return { ms: Math.round(performance.now() - started), reply: reply.trim().slice(0, 40), route }
}

// 读取服务支持的模型列表；部分服务不提供该接口，失败时由界面提示手动填写。
export async function listModels(cfg: AiSettings, signal: AbortSignal): Promise<string[]> {
  if (!endpoint(cfg.baseUrl)) throw new AiRequestError('请先填写有效的服务地址。')
  const { response } = await send(cfg, 'models', signal)
  if (!response.ok)
    throw new AiRequestError(
      statusMessage(response.status, await errorDetail(response)),
      response.status,
    )
  const body = (await response.json()) as {
    data?: { id?: unknown }[]
    models?: { name?: unknown }[]
  }
  const ids = (body.data ?? [])
    .map((item) => item.id)
    .concat((body.models ?? []).map((m) => m.name))
  return [
    ...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0)),
  ].sort()
}
