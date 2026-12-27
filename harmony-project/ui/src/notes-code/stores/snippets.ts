// 代码仓库管理片段、收藏和复制次数，列表和详情读取同一份数据。
import { defineStore } from 'pinia'
import type { Snippet } from '../../shell/types/models'

export const useSnippetsStore = defineStore('snippets', {
  state: () => ({ snippets: [] as Snippet[] }),
  actions: {
    saveSnippet(snippet: Snippet) {
      const index = this.snippets.findIndex((item) => item.id === snippet.id)
      if (index < 0) this.snippets.unshift(snippet)
      else this.snippets[index] = snippet
    },
    removeSnippet(id: string) {
      const index = this.snippets.findIndex((snippet) => snippet.id === id)
      if (index < 0) return undefined
      return this.snippets.splice(index, 1)[0]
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
