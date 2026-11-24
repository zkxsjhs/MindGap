// 以版本号区分旧快照。损坏的数据保留原文，方便用户恢复。
import type { PiniaPluginContext } from 'pinia'
import { toRaw } from 'vue'
import { toast } from '../services/toast'
import { timerSync } from './timerSync'
import { unpack } from './snapshot'
export function persist({ store }: PiniaPluginContext) {
  const key = 'studydock:' + store.$id
  const initial = structuredClone(toRaw(store.$state))
  let lastRaw: string | null = null
  let restoring = false
  function restore() {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(key)
      if (raw === null || raw === lastRaw) return
      lastRaw = raw
      const data = unpack(raw, initial)
      restoring = true
      store.$patch((state) => {
        Object.assign(state, data)
      })
    } catch {
      toast('本机快照无法恢复，已保留当前数据。')
      try {
        if (raw !== null) localStorage.setItem(key + ':recovery', raw)
      } catch {
        toast('本机存储暂不可用，本次修改仅在页面内保留。')
      }
    } finally {
      restoring = false
    }
  }
  restore()
  store.$subscribe(
    (_change, data) => {
      if (restoring) return
      try {
        const raw = JSON.stringify({ version: 1, data })
        localStorage.setItem(key, raw)
        lastRaw = raw
      } catch {
        toast('本机存储空间不足或不可用，本次修改尚未持久化。')
      }
    },
    { detached: true, flush: 'sync' },
  )
  if (store.$id === 'timer') return timerSync(key, restore)
}
