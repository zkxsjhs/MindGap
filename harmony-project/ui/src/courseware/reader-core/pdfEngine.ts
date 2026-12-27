// 用 PDF.js 的 legacy 构建渲染，原始字节和画布的生命周期由引擎管理。
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import {
  checkPage,
  fitWidth,
  readSource,
  searchPages,
  type ReaderEngine,
  type ReaderSource,
  type SearchOptions,
} from './engine'
import { Lru } from './lru'

export function setPdfWorker(url: string): void {
  GlobalWorkerOptions.workerSrc = url
}

export class PdfEngine implements ReaderEngine {
  private document?: PDFDocumentProxy
  private loading?: PDFDocumentLoadingTask
  private readonly abort = new AbortController()
  private cache = new Lru<string, HTMLCanvasElement>(4, (canvas) => {
    canvas.width = canvas.height = 0
  })
  // 每页文字占用很小，缓存后连续搜索不再重复解析
  private readonly texts = new Lru<number, string>(400, () => {})

  get pageCount(): number {
    return this.document?.numPages ?? 0
  }

  async open(source: ReaderSource): Promise<void> {
    if (!GlobalWorkerOptions.workerSrc || GlobalWorkerOptions.workerSrc === './pdf.worker.mjs')
      setPdfWorker(workerUrl)
    const data = await readSource(source, this.abort.signal)
    this.abort.signal.throwIfAborted()
    const resourceBase = new URL('./reader-resources/', document.baseURI)
    this.loading = getDocument({
      data,
      isEvalSupported: false,
      useSystemFonts: true,
      cMapUrl: new URL('cmaps/', resourceBase).href,
      cMapPacked: true,
      standardFontDataUrl: new URL('standard_fonts/', resourceBase).href,
    })
    this.document = await this.loading.promise
    if (!this.pageCount) throw new Error('课件中没有页面')
  }

  private async draw(page: number, cssWidth: number, ratio: number): Promise<HTMLCanvasElement> {
    checkPage(page, this.pageCount)
    const pdfPage = await this.document!.getPage(page)
    const width = pdfPage.getViewport({ scale: 1 }).width
    const viewport = pdfPage.getViewport({ scale: cssWidth / width })
    // 放大或横屏阅读时，单张缓存画布限制在约 16 MiB，CSS 显示尺寸保持不变。
    const density = Math.min(
      ratio,
      4096 / Math.max(viewport.width, viewport.height),
      Math.sqrt(4_194_304 / (viewport.width * viewport.height)),
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width * density)
    canvas.height = Math.ceil(viewport.height * density)
    canvas.style.width = cssWidth + 'px'
    canvas.style.height = viewport.height + 'px'
    const canvasContext = canvas.getContext('2d')
    if (!canvasContext) throw new Error('当前设备无法绘制课件')
    await pdfPage.render({ canvasContext, viewport, transform: [density, 0, 0, density, 0, 0] })
      .promise
    return canvas
  }

  async renderPage(page: number, container: HTMLElement, scale: number): Promise<void> {
    checkPage(page, this.pageCount)
    const width = Math.round(fitWidth(container) * scale)
    const ratio = window.devicePixelRatio || 1
    const key = [page, width, ratio].join('-')
    const canvas = this.cache.get(key) ?? (await this.draw(page, width, ratio))
    this.abort.signal.throwIfAborted()
    this.cache.set(key, canvas)
    // 缓存保留母版；并发翻页与淘汰时不会移动或清空当前屏幕的画布。
    const visible = document.createElement('canvas')
    visible.width = canvas.width
    visible.height = canvas.height
    visible.style.cssText = canvas.style.cssText
    visible.getContext('2d')?.drawImage(canvas, 0, 0)
    visible.setAttribute('aria-label', '课件第 ' + page + ' 页')
    container.replaceChildren(visible)
  }

  async renderThumbnail(page: number, canvas: HTMLCanvasElement): Promise<void> {
    const source = await this.draw(page, 112, 1)
    canvas.width = source.width
    canvas.height = source.height
    canvas.getContext('2d')?.drawImage(source, 0, 0)
    source.width = source.height = 0
  }

  async getPageText(page: number): Promise<string> {
    checkPage(page, this.pageCount)
    const cached = this.texts.get(page)
    if (cached !== undefined) return cached
    const content = await (await this.document!.getPage(page)).getTextContent()
    const text = content.items
      .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
      .join(' ')
    this.texts.set(page, text)
    return text
  }

  search(keyword: string, options?: SearchOptions): Promise<number[]> {
    return searchPages(this, keyword, options)
  }

  async destroy(): Promise<void> {
    this.abort.abort()
    this.cache.clear()
    this.texts.clear()
    await this.loading?.destroy()
    this.document = undefined
  }
}
