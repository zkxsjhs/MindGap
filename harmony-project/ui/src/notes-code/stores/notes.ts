// 笔记和课件分别保存。即使课件已删除，笔记正文和页锚点仍可查看。
import { defineStore } from 'pinia'
import type { Note } from '../../shell/types/models'

export const useNotesStore = defineStore('notes', {
  state: () => ({ notes: [] as Note[] }),
  actions: {
    saveNote(note: Note) {
      const index = this.notes.findIndex((item) => item.id === note.id)
      if (index < 0) this.notes.unshift(note)
      else this.notes[index] = note
    },
    removeNote(id: string) {
      const index = this.notes.findIndex((note) => note.id === id)
      if (index < 0) return undefined
      return this.notes.splice(index, 1)[0]
    },
    togglePin(id: string) {
      const note = this.notes.find((item) => item.id === id)
      if (note) note.pinned = !note.pinned
    },
  },
})
