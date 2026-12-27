// 同一来源的多个标签可以操作同一个番茄。持有浏览器锁后先刷新快照，再执行事件。
import { onScopeDispose } from 'vue'
import { toast } from '../../shell/services/toast'

declare module 'pinia' {
  export interface PiniaCustomProperties {
    $withTimerLock?: (change: () => void) => Promise<void>
  }
}

export function timerSync(key: string, restore: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.storageArea === localStorage && event.key === key) restore()
  }
  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  async function withLock(change: () => void) {
    const run = () => {
      restore()
      change()
    }
    if (!navigator.locks) {
      run()
      return
    }
    try {
      await navigator.locks.request(key, run)
    } catch {
      toast('本次计时操作未完成，请重试')
    }
  }
  return { $withTimerLock: withLock }
}
