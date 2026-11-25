// 全局提示：异步操作、存储层和删除撤销共用。最多同时显示 3 条，带操作按钮的提示停留更久。
import { reactive } from 'vue'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export interface ToastAction {
  label: string
  run: () => void
}

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
  action?: ToastAction
}

interface ToastOptions {
  tone?: ToastTone
  action?: ToastAction
  duration?: number
}

export const toasts = reactive<ToastItem[]>([])
let serial = 0
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export function dismiss(id: number) {
  const index = toasts.findIndex((item) => item.id === id)
  if (index >= 0) toasts.splice(index, 1)
  clearTimeout(timers.get(id))
  timers.delete(id)
}

export function toast(message: string, options: ToastOptions = {}) {
  const id = ++serial
  // 同一条提示重复出现时只保留最新的一条
  const same = toasts.find((item) => item.message === message && !item.action)
  if (same) dismiss(same.id)
  toasts.push({ id, message, tone: options.tone ?? 'info', action: options.action })
  while (toasts.length > 3) dismiss(toasts[0].id)
  const duration = options.duration ?? (options.action ? 6500 : 3800)
  timers.set(
    id,
    setTimeout(() => dismiss(id), duration),
  )
  return id
}

// 删除类操作统一提供「撤销」。
export function toastUndo(message: string, undo: () => void) {
  return toast(message, {
    tone: 'info',
    action: {
      label: '撤销',
      run: () => {
        undo()
        toast('已恢复', { tone: 'success' })
      },
    },
  })
}
