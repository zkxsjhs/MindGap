// 两端使用同一套页码、生命周期和文档接口，页码从 1 开始。
export type ReaderSource = string | Blob | ArrayBuffer
export type ReaderType = 'pdf' | 'pptx'

import type { UnsupportedStat } from '../core/pptxSupport'

export interface ReaderEngine {
  readonly pageCount: number
  open(source: ReaderSource): Promise<void>
  renderPage(page: number, container: HTMLElement, scale: number): Promise<void>
  renderThumbnail(page: number, canvas: HTMLCanvasElement): Promise<void>
  getPageText(page: number): Promise<string>
  search(keyword: string, options?: SearchOptions): Promise<number[]>
  // 仅 PPTX 引擎实现：当前页无法完整显示的元素统计（类型与数量）
  getUnsupported?(page: number): UnsupportedStat[]
  destroy(): Promise<void>
}

export interface SearchProgress {
  searched: number
  total: number
  hits: number[]
}

export interface SearchOptions {
  // 中断后 searchPages 抛出 AbortError；已搜到的部分命中通过 onProgress 带出，不会丢失
  signal?: AbortSignal
  onProgress?(progress: SearchProgress): void
}

export function checkPage(page: number, count: number): void {
  if (!Number.isInteger(page) || page < 1 || page > count) throw new Error('页码超出课件范围')
}

export function fitWidth(container: HTMLElement): number {
  return Math.max(1, container.clientWidth || Number(container.dataset.width) || 720)
}

export async function readSource(source: ReaderSource, signal?: AbortSignal): Promise<ArrayBuffer> {
  if (source instanceof ArrayBuffer) return source.slice(0)
  if (typeof source !== 'string') return source.arrayBuffer()
  const response = await fetch(source, { signal })
  if (!response.ok) throw new Error('读取课件失败，请重新打开文件')
  const bytes = await response.arrayBuffer()
  if (!bytes.byteLength) throw new Error('收到的课件是空文件，请从课件库重新导入')
  return bytes
}

export async function searchPages(
  engine: ReaderEngine,
  keyword: string,
  options?: SearchOptions,
): Promise<number[]> {
  const query = keyword.trim().toLocaleLowerCase()
  const pages: number[] = []
  const total = engine.pageCount
  if (!query) return pages
  // 开头也报一次，界面能立刻显示总数并进入“已搜索 0 / 总页数”状态
  options?.onProgress?.({ searched: 0, total, hits: [...pages] })
  for (let page = 1; page <= total; page++) {
    options?.signal?.throwIfAborted()
    if ((await engine.getPageText(page)).toLocaleLowerCase().includes(query)) pages.push(page)
    options?.onProgress?.({ searched: page, total, hits: [...pages] })
  }
  return pages
}
