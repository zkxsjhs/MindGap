// 界面只依赖此接口，体验模式和真实请求使用相同的数据流。
import type { AiSettings } from '../../shell/types/models'
import type { Message, Task } from './prompts'
import { MockProvider } from './mockProvider'
import { OpenAICompatibleProvider, validateConfig } from './openaiCompatible'
import { findProvider } from './providers'

export interface RequestData {
  task: Task
  messages: Message[]
  signal: AbortSignal
  language?: string
  maxTokens?: number
}

export interface AiProvider {
  chat(request: RequestData): Promise<string>
  chatStream(request: RequestData, onToken: (text: string) => void): Promise<string>
  chatJson(request: RequestData): Promise<unknown>
}

export function getProvider(settings: AiSettings, simulateError = false): AiProvider {
  return settings.useMock ? new MockProvider(simulateError) : new OpenAICompatibleProvider(settings)
}

export type AiStatus = 'off' | 'mock' | 'ready' | 'verified'

// off：还没有连接；mock：体验模式；ready：已填写但未测试；verified：测试连接成功过。
export function aiStatus(settings: AiSettings): AiStatus {
  if (settings.useMock) return 'mock'
  if (validateConfig(settings)) return 'off'
  return settings.verifiedAt > 0 ? 'verified' : 'ready'
}

export function aiLabel(settings: AiSettings): string {
  const status = aiStatus(settings)
  if (status === 'mock') return '体验模式'
  if (status === 'off') return '未连接'
  return findProvider(settings.preset).name + ' · ' + settings.model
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
