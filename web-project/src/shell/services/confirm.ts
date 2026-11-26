// 替代 window.confirm：统一样式、可读的说明和明确的按钮文字。调用方 await 得到用户的选择。
import { shallowRef } from 'vue'

export interface ConfirmOptions {
  title: string
  message?: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

interface Pending extends ConfirmOptions {
  resolve: (value: boolean) => void
}

export const pendingConfirm = shallowRef<Pending>()

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  pendingConfirm.value?.resolve(false)
  return new Promise((resolve) => {
    pendingConfirm.value = { ...options, resolve }
  })
}

export function settleConfirm(value: boolean) {
  const current = pendingConfirm.value
  pendingConfirm.value = undefined
  current?.resolve(value)
}
