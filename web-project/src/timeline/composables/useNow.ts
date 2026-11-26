// 共享的「当前时间」：多个组件共用一个定时器，组件卸载后自动停止。
import { onScopeDispose, ref } from 'vue'

export function useNow(interval = 1000) {
  const now = ref(Date.now())
  const handle = setInterval(() => {
    now.value = Date.now()
  }, interval)
  const refresh = () => {
    now.value = Date.now()
  }
  document.addEventListener('visibilitychange', refresh)
  onScopeDispose(() => {
    clearInterval(handle)
    document.removeEventListener('visibilitychange', refresh)
  })
  return now
}

export function formatClock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const mm = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')
  return h ? h + ':' + mm : mm
}
