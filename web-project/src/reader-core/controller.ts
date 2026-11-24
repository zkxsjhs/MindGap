// 用渲染序号隔离连续翻页和切换课件引起的异步结果。
import { PdfEngine } from './pdfEngine'
import { PptxEngine } from './pptxEngine'
import {
  checkPage,
  fitWidth,
  type ReaderSource,
  type ReaderType,
  type ReaderEngine,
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

  constructor(private readonly callbacks: ReaderCallbacks = {}) {}

  async open(type: ReaderType, source: ReaderSource): Promise<boolean> {
    const old = this.engine
    this.revision++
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

  report(error: unknown): void {
    this.callbacks.onError?.(error instanceof Error ? error.message : '读取课件失败')
  }

  async destroy(): Promise<void> {
    this.revision++
    const engine = this.engine
    this.engine = undefined
    await engine?.destroy()
  }
}
