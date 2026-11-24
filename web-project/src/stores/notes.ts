// 笔记和课件分别保存。即使课件已删除，笔记正文和页锚点仍可查看。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'
import type { Note } from '../types/models'

export const useNotesStore = defineStore('notes', {
  state: () => ({ notes: structuredClone(seed.notes) as Note[] }),
  actions: {
    saveNote(note: Note) {
      const index = this.notes.findIndex((item) => item.id === note.id)
      if (index < 0) this.notes.unshift(note)
      else this.notes[index] = note
    },
    removeNote(id: string) {
      this.notes = this.notes.filter((note) => note.id !== id)
    },
  },
})
