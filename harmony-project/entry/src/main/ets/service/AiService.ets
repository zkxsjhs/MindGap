// 使用原生 HTTP 调用 OpenAI 兼容服务，密钥仅放在请求头中。
import { http } from '@kit.NetworkKit'
import { aiEndpoint, requiresAiKey } from '../core/NativeStudy'
import { parseModelList, parseAiReply } from '../core/NativeAi'
import { AiSettings } from '../model/Models'

interface RequestMessage { role: string; content: string }
interface ChatRequest { model: string; temperature: number; stream: boolean; messages: RequestMessage[] }
interface RequestHeaders { 'Content-Type': string; Authorization?: string }

export class AiService {
  private request?: http.HttpRequest

  cancel(): void {
    const request = this.request
    this.request = undefined
    try { request?.destroy() } catch { console.warn('网络请求取消未完成') }
  }

  private async send(settings: AiSettings, path: string, body?: ChatRequest): Promise<string> {
    if (requiresAiKey(settings.baseUrl) && !settings.apiKey.trim()) throw new Error('请先保存 API Key')
    const url = aiEndpoint(settings.baseUrl, path)
    this.cancel()
    const request = http.createHttp()
    this.request = request
    try {
      const headers: RequestHeaders = { 'Content-Type': 'application/json' }
      if (settings.apiKey.trim()) headers.Authorization = 'Bearer ' + settings.apiKey.trim()
      const response = await request.request(url, {
        method: body ? http.RequestMethod.POST : http.RequestMethod.GET,
        header: headers,
        extraData: body ? JSON.stringify(body) : '',
        expectDataType: http.HttpDataType.STRING,
        connectTimeout: 15000,
        readTimeout: 60000
      })
      if (response.responseCode < 200 || response.responseCode >= 300) {
        throw new Error('服务返回 HTTP ' + response.responseCode + '，请核对地址、模型和密钥')
      }
      if (typeof response.result !== 'string') throw new Error('服务未返回文本 JSON')
      return response.result
    } finally {
      if (this.request === request) {
        this.request = undefined
        request.destroy()
      }
    }
  }

  async test(settings: AiSettings): Promise<string[]> {
    return parseModelList(await this.send(settings, '/models'))
  }

  async chat(settings: AiSettings, messages: RequestMessage[]): Promise<string> {
    if (!settings.model.trim()) throw new Error('请先填写模型名称')
    const body: ChatRequest = {
      model: settings.model.trim(), temperature: settings.temperature, stream: false, messages: messages
    }
    return parseAiReply(await this.send(settings, '/chat/completions', body))
  }
}
