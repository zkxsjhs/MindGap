// IIFE 的导出即 window.StudyReader；ArkTS 通过已登记的方法接收事件。
import { ReaderController } from './controller'
import type { ReaderSource, ReaderType } from './engine'

interface HarmonyBridge {
  onReady(count: number): void
  onPageChange(page: number): void
  onPageText(text: string): void
  onError(message: string): void
}
declare global {
  interface Window {
    harmonyBridge?: HarmonyBridge
  }
}

let page = 1
let count = 0
let currentScale = 1
const host = document.getElementById('page')!
const status = document.getElementById('status')!
const controller = new ReaderController({
  onReady(total) {
    count = total
    window.harmonyBridge?.onReady(total)
  },
  onPageChange(number) {
    page = number
    status.textContent = '第 ' + page + ' / ' + count + ' 页'
    document.querySelector<HTMLButtonElement>('#prev')!.disabled = number <= 1
    document.querySelector<HTMLButtonElement>('#next')!.disabled = number >= count
    window.harmonyBridge?.onPageChange(number)
  },
  onPageText(text) {
    window.harmonyBridge?.onPageText(text)
  },
  onError(message) {
    status.textContent = message
    window.harmonyBridge?.onError(message)
  },
})

export async function open(
  source: ReaderSource,
  type: ReaderType,
  initialPage = 1,
  nativeControls = false,
): Promise<void> {
  if (type !== 'pdf' && type !== 'pptx') {
    controller.report('仅支持 PDF 和 PPTX 课件')
    return
  }
  status.textContent = '正在打开课件…'
  document.querySelector('nav')!.hidden = nativeControls
  count = 0
  currentScale = 1
  host.replaceChildren()
  if (await controller.open(type, source)) await goTo(Math.max(1, Math.min(count, initialPage)))
}

export async function goTo(number: number): Promise<void> {
  await controller.show(number, host, currentScale)
}
export async function getPageText(number: number): Promise<string> {
  return (await controller.engine?.getPageText(number)) ?? ''
}
export async function search(keyword: string): Promise<number[]> {
  return (await controller.engine?.search(keyword)) ?? []
}
export async function setScale(scale: number): Promise<void> {
  if (!(scale >= 0.5 && scale <= 3)) {
    controller.report('缩放范围是 50% 到 300%')
    return
  }
  currentScale = scale
  if (count) await goTo(page)
}
export async function destroy(): Promise<void> {
  count = 0
  await controller.destroy()
  host.replaceChildren()
}
document.getElementById('prev')?.addEventListener('click', () => {
  if (page > 1) void goTo(page - 1)
})
document.getElementById('next')?.addEventListener('click', () => {
  if (page < count) void goTo(page + 1)
})
window.addEventListener('resize', () => {
  if (count) void goTo(page)
})
window.addEventListener('pagehide', () => {
  void destroy().catch((error) => controller.report(error))
})
