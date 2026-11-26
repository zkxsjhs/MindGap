// 元数据进入 Pinia，文件写入成功后才出现在课件列表。删除后保留内容几秒，便于撤销。
import { defineStore } from 'pinia'
import { writeFile, removeFile, readFile } from '../services/fileStore'
import type { StudyFile } from '../../shell/types/models'

export const acceptedTypes = ['pdf', 'pptx'] as const

export function fileExtension(name: string) {
  return name.split('.').pop()?.toLowerCase() ?? ''
}

// 应用自带的两份原创示例课件，供第一次使用时体验阅读器。
const samples = [
  { path: 'file/structures', name: '示例课件 · 数据结构.pdf', type: 'pdf' },
  { path: 'file/networks', name: '示例课件 · 计算机网络.pptx', type: 'pptx' },
]

export const useFilesStore = defineStore('files', {
  state: () => ({ files: [] as StudyFile[] }),
  actions: {
    async add(file: Blob, name: string, courseId?: string) {
      const ext = fileExtension(name)
      if (ext === 'ppt') throw new Error('「' + name + '」是旧版 .ppt，请先另存为 .pptx 或 PDF。')
      if (ext !== 'pdf' && ext !== 'pptx')
        throw new Error('「' + name + '」不是 PDF 或 PPTX 课件。')
      if (!file.size) throw new Error('「' + name + '」是空文件，请重新选择。')
      const id = crypto.randomUUID(),
        now = Date.now()
      await writeFile(id, file)
      this.files.unshift({
        id,
        name,
        type: ext,
        courseId,
        size: file.size,
        pageCount: 0,
        lastPage: 1,
        createdAt: now,
        lastOpenedAt: 0,
      })
      return id
    },
    async addSamples() {
      let added = 0
      for (const sample of samples) {
        if (this.files.some((file) => file.name === sample.name)) continue
        const response = await fetch(import.meta.env.BASE_URL + sample.path)
        if (!response.ok) throw new Error('示例课件读取失败，请检查网络或重新构建项目。')
        await this.add(await response.blob(), sample.name)
        added++
      }
      return added
    },
    async remove(id: string) {
      const index = this.files.findIndex((file) => file.id === id)
      if (index < 0) return undefined
      const blob = await readFile(id).catch(() => undefined)
      await removeFile(id)
      const [file] = this.files.splice(index, 1)
      return { file, blob, index }
    },
    async restore(file: StudyFile, blob: Blob | undefined, index: number) {
      if (blob) await writeFile(file.id, blob)
      if (!this.files.some((item) => item.id === file.id))
        this.files.splice(Math.min(index, this.files.length), 0, file)
    },
    rename(id: string, name: string) {
      const file = this.files.find((f) => f.id === id)
      if (file && name.trim()) file.name = name.trim()
    },
    setCourse(id: string, courseId?: string) {
      const file = this.files.find((f) => f.id === id)
      if (file) file.courseId = courseId || undefined
    },
    setPageCount(id: string, count: number) {
      const file = this.files.find((f) => f.id === id)
      if (file && count > 0) file.pageCount = count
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
