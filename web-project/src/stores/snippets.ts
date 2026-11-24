// 代码仓库管理片段、收藏和复制次数，列表和详情读取同一份数据。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'
import type { Snippet } from '../types/models'

export const useSnippetsStore = defineStore('snippets', {
  state: () => ({ snippets: structuredClone(seed.snippets) as Snippet[] }),
  actions: {
    saveSnippet(snippet: Snippet) {
      const index = this.snippets.findIndex((item) => item.id === snippet.id)
      if (index < 0) this.snippets.unshift(snippet)
      else this.snippets[index] = snippet
    },
    removeSnippet(id: string) {
      this.snippets = this.snippets.filter((snippet) => snippet.id !== id)
    },
    toggleStar(id: string) {
      const item = this.snippets.find((row) => row.id === id)
      if (item) item.starred = !item.starred
    },
    markCopied(id: string) {
      const item = this.snippets.find((row) => row.id === id)
      if (item) item.useCount += 1
    },
  },
})
