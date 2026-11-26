// 对话与学习资料分开保存。新会话在第一次发送问题时建立。
import { defineStore } from 'pinia'
import type { Conversation } from '../../shell/types/models'

export const useAiStore = defineStore('ai', {
  state: () => ({ conversations: [] as Conversation[] }),
  actions: {
    create(title: string) {
      const id = crypto.randomUUID()
      this.conversations.unshift({
        id,
        title: title.replace(/\s+/g, ' ').trim().slice(0, 30) || '新对话',
        messages: [],
        updatedAt: Date.now(),
      })
      return id
    },
    append(id: string, role: string, content: string, error?: string) {
      const chat: Conversation | undefined = this.conversations.find((c) => c.id === id)
      if (!chat) return
      chat.updatedAt = Date.now()
      chat.messages.push({
        id: crypto.randomUUID(),
        role,
        content,
        createdAt: chat.updatedAt,
        ...(error ? { error } : {}),
      })
      // 最近使用的对话排在前面
      const index = this.conversations.indexOf(chat)
      if (index > 0) this.conversations.unshift(...this.conversations.splice(index, 1))
    },
    removeLast(id: string) {
      this.conversations.find((c) => c.id === id)?.messages.pop()
    },
    rename(id: string, title: string) {
      const chat = this.conversations.find((c) => c.id === id)
      if (chat && title.trim()) chat.title = title.trim().slice(0, 30)
    },
    remove(id: string) {
      this.conversations = this.conversations.filter((c) => c.id !== id)
    },
  },
})
