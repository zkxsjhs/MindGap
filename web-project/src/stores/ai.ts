// 对话与学习资料分开保存。新会话在第一次发送问题时建立。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'
import type { Conversation } from '../types/models'
export const useAiStore = defineStore('ai', {
  state: () => ({ conversations: structuredClone(seed.conversations) }),
  actions: {
    create(title: string) {
      const id = crypto.randomUUID()
      this.conversations.unshift({
        id,
        title: title.slice(0, 30),
        messages: [],
        updatedAt: Date.now(),
      })
      return id
    },
    append(id: string, role: string, content: string) {
      const chat: Conversation | undefined = this.conversations.find((c) => c.id === id)
      if (chat) {
        chat.updatedAt = Date.now()
        chat.messages.push({ id: crypto.randomUUID(), role, content, createdAt: chat.updatedAt })
      }
    },
  },
})
