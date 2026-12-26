// 数据备份：所有内容只存在本机浏览器里，换电脑或清理浏览器前可以导出一份 JSON，之后再导入恢复。
import type { Store } from 'pinia'
import { toRaw } from 'vue'
import type { StudyFile } from '../types/models'
import { summarizeStorage } from '../core/storageUsage'
import { readFile, restoreFiles, clearFiles } from '../../courseware/services/fileStore'
import { restore, SNAPSHOT_VERSION } from '../plugins/snapshot'
import { migrate } from '../plugins/migrate'
import { initialState, storageKey } from '../plugins/persist'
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
  const backup: Backup = {
    app: 'mindgap',
    version: SNAPSHOT_VERSION,
    exportedAt: Date.now(),
    stores: {},
  }
  const missing: string[] = []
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
    for (const file of backup.stores.files.files as StudyFile[]) {
      try {
        const blob = await readFile(file.id)
        backup.files.push({ id: file.id, data: await toBase64(blob), mime: blob.type })
      } catch {
        missing.push(file.name)
      }
    }
  }
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  return { blob, missing }
}

export interface RestoreSummary {
  courses: number
  notes: number
  snippets: number
  files: number
  sessions: number
}

function isRecord(value: unknown): value is Fields {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function validateBackup(value: unknown): asserts value is Backup {
  if (!isRecord(value) || value.app !== 'mindgap' || !isRecord(value.stores))
    throw new Error('这不是 MindGap 导出的备份文件。')
  const { stores, version, exportedAt, files } = value
  if (version !== 0 && version !== 1 && version !== SNAPSHOT_VERSION)
    throw new Error('当前版本无法读取这份备份，请核对导出时的 MindGap 版本。')
  if (typeof exportedAt !== 'number' || !Number.isFinite(new Date(exportedAt).getTime()))
    throw new Error('备份里的导出时间无效。')
  if (
    !storeDefinitions.some(({ $id }) => Object.hasOwn(stores, $id)) ||
    !Object.values(stores).every(isRecord)
  )
    throw new Error('备份里的书桌数据不完整。')
  if (files === undefined) return
  if (!Array.isArray(files)) throw new Error('备份里的课件列表有误。')
  const index = isRecord(stores.files) ? stores.files.files : undefined
  const ids = new Set(Array.isArray(index) ? index.filter(isRecord).map((item) => item.id) : [])
  for (const file of files) {
    if (
      !isRecord(file) ||
      typeof file.id !== 'string' ||
      !file.id ||
      !ids.delete(file.id) ||
      typeof file.data !== 'string' ||
      !file.data ||
      typeof file.mime !== 'string'
    )
      throw new Error('课件原件与备份目录不匹配，请重新导出。')
  }
}

export function inspectBackup(text: string): Backup {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('这个文件不是有效的 JSON 备份。')
  }
  validateBackup(value)
  return value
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
  validateBackup(backup)
  const prepared: [Store, Fields][] = []
  for (const store of stores()) {
    const data = backup.stores[store.$id]
    if (!data) continue
    const defaults = initialState(store)
    if (!Object.keys(defaults).some((key) => Object.hasOwn(data, key)))
      throw new Error('备份中缺少「' + store.$id + '」的有效数据。')
    try {
      prepared.push([store, restore(migrate(store.$id, backup.version, data), defaults)])
    } catch (error) {
      throw new Error(
        '备份中的「' + store.$id + '」数据损坏：' + (error instanceof Error ? error.message : ''),
      )
    }
  }
  const files = new Map<string, Blob>()
  const index = (backup.stores.files?.files ?? []) as StudyFile[]
  const sizes = new Map(index.map((file) => [file.id, file.size]))
  if (sizes.size !== index.length) throw new Error('备份里的课件编号重复，请重新导出。')
  try {
    for (const file of backup.files ?? []) {
      const blob = fromBase64(file.data, file.mime)
      if (blob.size !== sizes.get(file.id)) throw new Error('课件大小与记录不符')
      files.set(file.id, blob)
    }
  } catch {
    throw new Error('有课件无法解码或内容不完整，请重新导出备份。')
  }

  // 先试写文本快照。超出配额或课件事务失败时，按相反顺序还原已写的键。
  const previous: [string, string | null][] = []
  try {
    for (const [store, data] of prepared) {
      const key = storageKey(store.$id)
      const old = localStorage.getItem(key)
      localStorage.setItem(key, JSON.stringify({ version: SNAPSHOT_VERSION, data }))
      previous.push([key, old])
    }
    await restoreFiles(files)
  } catch {
    for (const [key, value] of previous.reverse()) {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    }
    throw new Error('备份没能保存，请检查浏览器的可用空间后重试。')
  }
  for (const [store, data] of prepared)
    store.$patch((state: Fields) => {
      Object.assign(state, data)
    })
}

export async function clearAllData() {
  // 课件清理失败时，书桌仍可继续使用和导出。
  await clearFiles()
  const list = stores()
  for (const key of activeUserKeys()) localStorage.removeItem(key)
  list.forEach((store) => store.$dispose())
  location.reload()
}
