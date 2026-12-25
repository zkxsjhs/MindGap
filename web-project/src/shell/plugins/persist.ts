// 以版本号区分旧快照，先迁移再补齐字段。损坏的数据保留原文，方便用户恢复。
// 数据保存在当前本机用户名下（见 services/users.ts），不同用户互不影响。
import type { PiniaPluginContext } from 'pinia'
import { toRaw } from 'vue'
import { toast } from '../services/toast'
import { timerSync } from '../../timeline/plugins/timerSync'
import { readSnapshot, restore as restoreFields, SNAPSHOT_VERSION } from './snapshot'
import { migrate } from './migrate'
import { userStorageKey } from '../services/users'

/** 每个 store 在当前用户名下的存储键 */
export const storageKey = (id: string) => userStorageKey(id)

// 导入旧备份时，缺少的字段沿用初始值，避免把当前书桌的密钥带到另一套 AI 配置里。
const defaults = new WeakMap<object, Record<string, unknown>>()
export function initialState(store: PiniaPluginContext['store']) {
  return defaults.get(store) ?? structuredClone(toRaw(store.$state))
}

export function persist({ store }: PiniaPluginContext) {
  const key = storageKey(store.$id)
  const initial = structuredClone(toRaw(store.$state))
  defaults.set(store, initial)
  let lastRaw: string | null = null
  let restoring = false
  function restore() {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(key)
      if (raw === null || raw === lastRaw) return
      lastRaw = raw
      const saved = readSnapshot(raw)
      const data = restoreFields(migrate(store.$id, saved.version, saved.data), initial)
      restoring = true
      store.$patch((state) => {
        Object.assign(state, data)
      })
      // 迁移过的旧快照立即以新版本写回，下次打开不再重复迁移。
      if (saved.version !== SNAPSHOT_VERSION) {
        restoring = false
        save(store.$state)
      }
    } catch {
      toast('本机快照无法恢复，已保留当前数据。', { tone: 'warning' })
      try {
        if (raw !== null) localStorage.setItem(key + ':recovery', raw)
      } catch {
        toast('本机存储暂不可用，本次修改仅在页面内保留。', { tone: 'warning' })
      }
    } finally {
      restoring = false
    }
  }
  function save(data: unknown) {
    try {
      const raw = JSON.stringify({ version: SNAPSHOT_VERSION, data })
      localStorage.setItem(key, raw)
      lastRaw = raw
    } catch (error) {
      const message =
        error instanceof DOMException && error.name === 'QuotaExceededError'
          ? '本机存储已满，本次修改尚未保存。请从设置导出备份，再清理不需要的数据。'
          : '本机存储暂不可用，本次修改尚未保存。请从设置导出备份。'
      toast(message, { tone: 'warning' })
    }
  }
  restore()
  store.$subscribe(
    (_change, data) => {
      if (!restoring) save(data)
    },
    { detached: true, flush: 'sync' },
  )
  if (store.$id === 'timer') return timerSync(key, restore)
}
