// 各页面通过 openAi() 打开右侧 AI 助手，并带上当前的学习材料（课件页、笔记、代码或课表文本）。
import { shallowRef } from 'vue'
import type { AiPayload } from '../core/ai-context'
import type { Task } from '../ai/prompts'

export interface AiRequest {
  task: Task
  kind: string
  payload: AiPayload
  // 自动发送：从页面上的快捷按钮打开时直接开始生成
  autoSend?: boolean
  nonce: number
}

export const aiRequest = shallowRef<AiRequest>()
export const aiOpen = shallowRef(false)
let nonce = 0

export function openAi(
  task: Task = 'chat',
  kind = 'chat',
  payload: AiPayload = {},
  autoSend = false,
) {
  aiRequest.value = { task, kind, payload, autoSend, nonce: ++nonce }
  aiOpen.value = true
}

export function closeAi() {
  aiOpen.value = false
}
