// 用渲染序号隔离连续翻页和切换课件引起的异步结果。
import { PdfEngine } from './pdfEngine'
import { PptxEngine } from './pptxEngine'
import {
  checkPage,
  fitWidth,
  searchPages,
  type ReaderSource,
  type ReaderType,
  type ReaderEngine,
  type SearchOptions,
  type SearchProgress,
} from './engine'

export interface ReaderCallbacks {
  onReady?(count: number): void
  onPageChange?(page: number): void
  onPageText?(text: string): void
  onError?(message: string): void
}

export class ReaderController {
  engine?: ReaderEngine
  private revision = 0
  private searchAbort?: AbortController

  constructor(private readonly callbacks: ReaderCallbacks = {}) {}

  async open(type: ReaderType, source: ReaderSource): Promise<boolean> {
    const old = this.engine
    this.revision++
    // 引擎即将被替换，进行中的搜索立刻取消，避免继续在旧文档上逐页取文字
    this.searchAbort?.abort()
    this.searchAbort = undefined
    const engine = type === 'pdf' ? new PdfEngine() : new PptxEngine()
    this.engine = engine
    try {
      await old?.destroy()
      await engine.open(source)
      if (this.engine !== engine) return false
      this.callbacks.onReady?.(engine.pageCount)
      return true
    } catch (error) {
      if (this.engine === engine) this.report(error)
      return false
    }
  }

  async show(page: number, container: HTMLElement, scale = 1): Promise<void> {
    const engine = this.engine
    if (!engine) return
    const revision = ++this.revision
    try {
      checkPage(page, engine.pageCount)
      const staging = document.createElement('div')
      staging.dataset.width = String(fitWidth(container))
      await engine.renderPage(page, staging, scale)
      const text = await engine.getPageText(page)
      if (revision !== this.revision) return
      container.replaceChildren(...staging.childNodes)
      this.callbacks.onPageChange?.(page)
      this.callbacks.onPageText?.(text)
    } catch (error) {
      if (revision === this.revision) this.report(error)
    }
  }

  // 全文搜索：切换课件、重新打开或再次调用时自动取消上一次；外部 signal 与进度均为可选，
  // 鸿蒙 StudyReader.search(keyword) 的单参调用方式不受影响。
  async search(keyword: string, options?: SearchOptions): Promise<number[]> {
    const engine = this.engine
    if (!engine) return []
    this.searchAbort?.abort()
    const searchAbort = new AbortController()
    this.searchAbort = searchAbort
    const onExternalAbort = () => searchAbort.abort()
    if (options?.signal?.aborted) searchAbort.abort()
    else options?.signal?.addEventListener('abort', onExternalAbort, { once: true })
    const onProgress = options?.onProgress
    try {
      return await searchPages(engine, keyword, {
        signal: searchAbort.signal,
        // 文件已切换或已被外部取消时不再向界面推送过期进度
        onProgress: onProgress
          ? (progress: SearchProgress) => {
              if (this.searchAbort === searchAbort && !searchAbort.signal.aborted)
                onProgress(progress)
            }
          : undefined,
      })
    } finally {
      options?.signal?.removeEventListener('abort', onExternalAbort)
      if (this.searchAbort === searchAbort) this.searchAbort = undefined
    }
  }

  report(error: unknown): void {
    this.callbacks.onError?.(error instanceof Error ? error.message : '读取课件失败')
  }

  async destroy(): Promise<void> {
    this.revision++
    this.searchAbort?.abort()
    this.searchAbort = undefined
    const engine = this.engine
    this.engine = undefined
    await engine?.destroy()
  }
}
