// 元数据进入 Pinia，文件写入成功后才出现在课件列表。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'
import { writeFile, removeFile } from '../services/fileStore'
export const useFilesStore = defineStore('files', {
  state: () => ({ files: structuredClone(seed.files) }),
  actions: {
    async add(file: File, courseId?: string) {
      const ext = file.name.split('.').pop()?.toLowerCase()
      if (ext !== 'pdf' && ext !== 'pptx') throw new Error('请选择 PDF 或 PPTX 课件。')
      if (!file.size) throw new Error('文件内容为空，请重新选择课件。')
      const id = crypto.randomUUID(),
        now = Date.now()
      await writeFile(id, file)
      this.files.unshift({
        id,
        name: file.name,
        type: ext,
        courseId,
        size: file.size,
        pageCount: 0,
        lastPage: 1,
        createdAt: now,
        lastOpenedAt: 0,
      })
    },
    async remove(id: string) {
      await removeFile(id)
      this.files = this.files.filter((file) => file.id !== id)
    },
    mark(id: string, page: number, count?: number) {
      const file = this.files.find((f) => f.id === id)
      if (file) {
        file.lastPage = page
        file.lastOpenedAt = Date.now()
        if (count) file.pageCount = count
      }
    },
  },
})
