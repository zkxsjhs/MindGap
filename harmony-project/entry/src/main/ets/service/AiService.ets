// 使用原生 HTTP 调用 OpenAI 兼容服务，密钥仅放在请求头中。
import { http } from '@kit.NetworkKit'
import { aiEndpoint } from '../core/NativeStudy'
import { AiSettings } from '../model/Models'

interface RequestMessage { role: string; content: string }
interface ChatRequest { model: string; temperature: number; stream: boolean; messages: RequestMessage[] }
interface ReplyMessage { content: string }
interface ReplyChoice { message: ReplyMessage }
interface ReplyBody { choices: ReplyChoice[] }
interface ModelItem { id: string }
interface ModelBody { data: ModelItem[] }

export class AiService {
  private request?: http.HttpRequest

  cancel(): void {
    this.request?.destroy()
    this.request = undefined
  }

  private async send(settings: AiSettings, path: string, body?: ChatRequest): Promise<string> {
    if (!settings.apiKey.trim()) throw new Error('请先保存 API Key')
    const url = aiEndpoint(settings.baseUrl, path)
    this.cancel()
    const request = http.createHttp()
    this.request = request
    try {
      const response = await request.request(url, {
        method: body ? http.RequestMethod.POST : http.RequestMethod.GET,
        header: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + settings.apiKey.trim() },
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
      request.destroy()
      if (this.request === request) this.request = undefined
    }
  }

  async test(settings: AiSettings): Promise<string[]> {
    const parsed = JSON.parse(await this.send(settings, '/models')) as ModelBody
    if (!parsed || !Array.isArray(parsed.data)) throw new Error('模型列表格式不符合 OpenAI 接口')
    return parsed.data.filter(row => typeof row.id === 'string').map(row => row.id)
  }

  async chat(settings: AiSettings, messages: RequestMessage[]): Promise<string> {
    if (!settings.model.trim()) throw new Error('请先填写模型名称')
    const body: ChatRequest = {
      model: settings.model.trim(), temperature: settings.temperature, stream: false, messages: messages
    }
    const parsed = JSON.parse(await this.send(settings, '/chat/completions', body)) as ReplyBody
    const content = parsed?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) throw new Error('服务没有返回回答内容')
    return content
  }
}

