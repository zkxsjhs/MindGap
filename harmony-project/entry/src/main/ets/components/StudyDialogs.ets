// 统一确认交互，只有用户明确确认后才执行删除、覆盖或新增操作。
import { UIContext } from '@kit.ArkUI'

export interface ConfirmationOptions {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
}

export function confirmAction(context: UIContext, options: ConfirmationOptions): void {
  context.showAlertDialog({
    title: options.title,
    message: options.message,
    primaryButton: { value: options.cancelLabel, action: () => {} },
    secondaryButton: { value: options.confirmLabel, action: options.onConfirm },
  })
}

export function confirmDiscard(context: UIContext, changed: boolean, action: () => void): void {
  if (!changed) {
    action()
    return
  }
  confirmAction(context, {
    title: '放弃未保存的修改？',
    message: '当前编辑内容还没有保存。',
    confirmLabel: '放弃修改',
    cancelLabel: '继续编辑',
    onConfirm: action,
  })
}

export function confirmDelete(
  context: UIContext,
  title: string,
  message: string,
  action: () => void,
): void {
  confirmAction(context, {
    title: title,
    message: message,
    confirmLabel: '删除',
    cancelLabel: '保留',
    onConfirm: action,
  })
}
