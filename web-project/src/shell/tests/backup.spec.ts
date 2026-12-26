// @vitest-environment jsdom
// 备份文件的识别与统计：恢复前先给用户看清楚会写入什么。
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import {
  applyBackup,
  createBackup,
  inspectBackup,
  summarize,
  type Backup,
} from '../services/backup'
import { persist, storageKey } from '../plugins/persist'
import { useSettingsStore } from '../stores/settings'
import { useFilesStore } from '../../courseware/stores/files'
import { restoreFiles, readFile } from '../../courseware/services/fileStore'

vi.mock('../../courseware/services/fileStore', () => ({
  restoreFiles: vi.fn(),
  readFile: vi.fn(),
}))

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  localStorage.clear()
  pinia = createPinia().use(persist)
  createApp({}).use(pinia)
})
afterEach(() => {
  disposePinia(pinia)
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

const file = {
  id: 'a',
  name: '期末复习.pdf',
  type: 'pdf',
  size: 1,
  pageCount: 1,
  lastPage: 1,
  lastOpenedAt: 0,
  createdAt: 1,
}
const attachment = { id: 'a', data: 'YQ==', mime: 'application/pdf' }
const backup: Backup = {
  app: 'mindgap',
  version: 2,
  exportedAt: 1,
  stores: { files: { files: [file, { ...file, id: 'b' }] }, settings: { theme: 'dark' } },
  files: [attachment],
}

it.each([
  { stores: [] },
  { stores: { other: {} } },
  { version: 3 },
  { exportedAt: null },
  { files: {} },
  { files: [{ ...attachment, id: 'unknown' }] },
  { files: [attachment, attachment] },
])('拦住无法识别的备份 %j', (change) => {
  expect(() => inspectBackup(JSON.stringify({ ...backup, ...change }))).toThrow()
})

it('最后一份课件损坏时，前面的原件和书桌都不写入', async () => {
  await expect(
    applyBackup({ ...backup, files: [attachment, { ...attachment, id: 'b', data: '%' }] }),
  ).rejects.toThrow('解码')
  expect(restoreFiles).not.toHaveBeenCalled()
  expect(localStorage.length).toBe(0)
})

it('拒绝能解码但大小与原件不符的课件', async () => {
  await expect(
    applyBackup({ ...backup, files: [{ ...attachment, data: 'YWI=' }] }),
  ).rejects.toThrow('不完整')
  expect(restoreFiles).not.toHaveBeenCalled()
})

it('空的笔记对象不能覆盖现有笔记', async () => {
  await expect(applyBackup({ ...backup, stores: { notes: {} }, files: [] })).rejects.toThrow(
    '有效数据',
  )
  expect(localStorage.length).toBe(0)
})

it('写入课件失败时还原旧快照，删除本次新建的键', async () => {
  const settings = useSettingsStore()
  settings.theme = 'light'
  const old = localStorage.getItem(storageKey('settings'))
  vi.mocked(restoreFiles).mockRejectedValueOnce(new Error('空间不足'))
  await expect(applyBackup(backup)).rejects.toThrow('可用空间')
  expect(localStorage.getItem(storageKey('settings'))).toBe(old)
  expect(localStorage.getItem(storageKey('files'))).toBeNull()
  expect(settings.theme).toBe('light')
  expect(useFilesStore().files).toEqual([])
})

it('文本超出配额时不写课件，也不留下部分索引', async () => {
  const original = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem')
    .mockImplementationOnce(function (this: Storage, key, value) {
      original.call(this, key, value)
    })
    .mockImplementationOnce(() => {
      throw new DOMException('满了', 'QuotaExceededError')
    })
  await expect(applyBackup(backup)).rejects.toThrow('可用空间')
  expect(restoreFiles).not.toHaveBeenCalled()
  expect(localStorage.length).toBe(0)
})

it('恢复旧设置时不沿用当前书桌的密钥', async () => {
  const settings = useSettingsStore()
  settings.ai.apiKey = 'test-only'
  await applyBackup(backup)
  expect(settings.ai.apiKey).toBe('')
  expect(settings.theme).toBe('dark')
  expect(useFilesStore().files).toHaveLength(2)
})

it('读不到原件时仍可导出索引，并列出缺失的文件名', async () => {
  useFilesStore().files.push(file)
  vi.mocked(readFile).mockRejectedValueOnce(new Error('原件不存在'))
  const result = await createBackup({ includeKey: false, includeFiles: true })
  expect(result.missing).toEqual([file.name])
  expect(result.blob.size).toBeGreaterThan(0)
})

it('拒绝非 JSON 和不是 MindGap 导出的文件', () => {
  expect(() => inspectBackup('不是 JSON')).toThrow('有效的 JSON')
  expect(() => inspectBackup('{"app":"other","stores":{}}')).toThrow('不是 MindGap 导出的备份')
})

it('统计备份里的课程、笔记、代码、课件和专注记录', () => {
  const backup = inspectBackup(
    JSON.stringify({
      app: 'mindgap',
      version: 2,
      exportedAt: 1,
      stores: {
        schedule: { courses: [{}, {}] },
        notes: { notes: [{}] },
        snippets: { snippets: [] },
        timer: { sessions: [{}, {}, {}] },
      },
    }),
  )
  expect(summarize(backup)).toEqual({ courses: 2, notes: 1, snippets: 0, files: 0, sessions: 3 })
})
