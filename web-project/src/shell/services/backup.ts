// 数据备份：所有内容只存在本机浏览器里，换电脑或清理浏览器前可以导出一份 JSON，之后再导入恢复。
import type { Store } from 'pinia'
import { toRaw } from 'vue'
import { summarizeStorage } from '../core/storageUsage'
import { readFile, writeFile, clearFiles } from '../../courseware/services/fileStore'
import { restore } from '../plugins/snapshot'
import { migrate } from '../plugins/migrate'
import { storageKey } from '../plugins/persist'
import { activeUserKeys } from './users'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { useTimerStore } from '../../timeline/stores/timer'
import { useFilesStore } from '../../courseware/stores/files'
import { useNotesStore } from '../../notes-code-ai/stores/notes'
import { useSnippetsStore } from '../../notes-code-ai/stores/snippets'
import { useAiStore } from '../../notes-code-ai/stores/ai'
import { useSettingsStore } from '../stores/settings'

type Fields = Record<string, unknown>

interface BackupFile {
  id: string
  data: string
  mime: string
}

export interface Backup {
  app: 'mindgap'
  version: number
  exportedAt: number
  stores: Record<string, Fields>
  files?: BackupFile[]
}

const storeDefinitions = [
  useScheduleStore,
  useTimerStore,
  useFilesStore,
  useNotesStore,
  useSnippetsStore,
  useAiStore,
  useSettingsStore,
]

function stores(): Store[] {
  return storeDefinitions.map((useStore) => useStore()) as unknown as Store[]
}

export function readStorageUsage() {
  try {
    const ownKeys = new Set(activeUserKeys())
    const categories = new Map(storeDefinitions.map(({ $id }) => [storageKey($id), $id]))
    const entries = []
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (key === null) continue
      const value = localStorage.getItem(key)
      if (value === null) continue
      const category = ownKeys.has(key) ? (categories.get(key) ?? 'other') : undefined
      entries.push({ key, value, category })
    }
    return summarizeStorage(entries)
  } catch {
    return undefined
  }
}

async function toBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

function fromBase64(data: string, mime: string) {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export async function createBackup(options: { includeFiles: boolean; includeKey: boolean }) {
  const backup: Backup = { app: 'mindgap', version: 2, exportedAt: Date.now(), stores: {} }
  for (const store of stores())
    backup.stores[store.$id] = structuredClone(toRaw(store.$state)) as Fields
  const settings = backup.stores.settings as {
    ai?: { apiKey?: string; profiles?: { apiKey: string }[] }
  }
  if (!options.includeKey && settings.ai) {
    settings.ai.apiKey = ''
    settings.ai.profiles?.forEach((profile) => (profile.apiKey = ''))
  }
  if (options.includeFiles) {
    backup.files = []
    for (const file of useFilesStore().files) {
      try {
        const blob = await readFile(file.id)
        backup.files.push({ id: file.id, data: await toBase64(blob), mime: blob.type })
      } catch {
        /* 内容丢失的课件跳过，元数据仍然导出 */
      }
    }
  }
  return new Blob([JSON.stringify(backup)], { type: 'application/json' })
}

export interface RestoreSummary {
  courses: number
  notes: number
  snippets: number
  files: number
  sessions: number
}

export function inspectBackup(text: string): Backup {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('这个文件不是有效的 JSON 备份。')
  }
  const backup = value as Partial<Backup>
  if (backup?.app !== 'mindgap' || typeof backup.stores !== 'object' || !backup.stores)
    throw new Error('这不是 MindGap 导出的备份文件。')
  return backup as Backup
}

export function summarize(backup: Backup): RestoreSummary {
  const count = (id: string, key: string) => {
    const list = (backup.stores[id] as Fields | undefined)?.[key]
    return Array.isArray(list) ? list.length : 0
  }
  return {
    courses: count('schedule', 'courses'),
    notes: count('notes', 'notes'),
    snippets: count('snippets', 'snippets'),
    files: count('files', 'files'),
    sessions: count('timer', 'sessions'),
  }
}

// 先校验全部数据，确认无误后再一起写入，避免恢复到一半。
export async function applyBackup(backup: Backup) {
  const prepared: [Store, Fields][] = []
  for (const store of stores()) {
    const data = backup.stores[store.$id]
    if (!data) continue
    const defaults = structuredClone(toRaw(store.$state)) as Fields
    try {
      prepared.push([store, restore(migrate(store.$id, backup.version, data), defaults)])
    } catch (error) {
      throw new Error(
        '备份中的「' + store.$id + '」数据损坏：' + (error instanceof Error ? error.message : ''),
      )
    }
  }
  for (const file of backup.files ?? []) await writeFile(file.id, fromBase64(file.data, file.mime))
  for (const [store, data] of prepared)
    store.$patch((state: Fields) => {
      Object.assign(state, data)
    })
}

export async function clearAllData() {
  // 先停止自动保存，再清空存储并刷新页面
  const list = stores()
  const ids = list.map((store) => store.$id)
  list.forEach((store) => store.$dispose())
  for (const id of ids) localStorage.removeItem(storageKey(id))
  // 只清空当前用户名下的数据，其他用户不受影响
  for (const key of activeUserKeys()) localStorage.removeItem(key)
  await clearFiles()
  location.reload()
}
