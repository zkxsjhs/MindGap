// 界面只依赖此接口，离线演示和真实请求使用相同的数据流。
import type { AiSettings } from '../types/models'
import type { Message, Task } from './prompts'
import { MockProvider } from './mockProvider'
import { OpenAICompatibleProvider } from './openaiCompatible'
export interface RequestData {
  task: Task
  messages: Message[]
  signal: AbortSignal
  language?: string
}
export interface AiProvider {
  chat(request: RequestData): Promise<string>
  chatStream(request: RequestData, onToken: (text: string) => void): Promise<string>
  chatJson(request: RequestData): Promise<unknown>
}
export function getProvider(settings: AiSettings, simulateError = false): AiProvider {
  return settings.useMock ? new MockProvider(simulateError) : new OpenAICompatibleProvider(settings)
}
export function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const cancel = () => {
      clearTimeout(handle)
      reject(signal.reason)
    }
    const handle = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    signal.addEventListener('abort', cancel, { once: true })
  })
}
