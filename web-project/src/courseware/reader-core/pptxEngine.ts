// PPTX 和 PDF 暴露相同操作，缩略图复用正文的渲染布局。
import { parse } from 'pptxtojson/dist/index.js'
import html2canvas from 'html2canvas'
import {
  checkPage,
  fitWidth,
  readSource,
  searchPages,
  type ReaderEngine,
  type ReaderSource,
  type SearchOptions,
} from './engine'
import { renderSlide, slideText } from './slideRenderer'
import { Lru } from './lru'
import { unsupportedElements, type UnsupportedStat } from '../core/pptxSupport'

export class PptxEngine implements ReaderEngine {
  private deck?: Awaited<ReturnType<typeof parse>>
  private abort = new AbortController()
  // 幻灯文字在内存里，缓存后重复搜索不再逐页重新拼字符串
  private readonly texts = new Lru<number, string>(400, () => {})

  get pageCount(): number {
    return this.deck?.slides.length ?? 0
  }

  async open(source: ReaderSource): Promise<void> {
    const data = await readSource(source, this.abort.signal)
    const deck = await parse(data, { imageMode: 'base64', videoMode: 'none', audioMode: 'none' })
    this.abort.signal.throwIfAborted()
    if (!deck.slides.length || !(deck.size.width > 0 && deck.size.height > 0))
      throw new Error('PPTX 中没有可读页面')
    this.deck = deck
  }

  async renderPage(page: number, container: HTMLElement, scale: number): Promise<void> {
    checkPage(page, this.pageCount)
    container.replaceChildren(
      renderSlide(this.deck!.slides[page - 1]!, this.deck!.size, fitWidth(container) * scale),
    )
  }

  async renderThumbnail(page: number, canvas: HTMLCanvasElement): Promise<void> {
    checkPage(page, this.pageCount)
    const preview = renderSlide(this.deck!.slides[page - 1]!, this.deck!.size, 112)
    preview.style.position = 'absolute'
    preview.style.top = '0'
    preview.style.left = '-20000px'
    document.body.append(preview)
    try {
      const thumbnail = await html2canvas(preview, {
        logging: false,
        scale: 1,
        backgroundColor: '#ffffff',
        // 整页外壳与 head 链接会让克隆的 iframe 重拉 CSS、图标和预加载脚本。
        // 幻灯片自带内联排版；只克隆到该页的祖先以及该页自己的子树。
        ignoreElements: (node) =>
          node !== document.head && !node.contains(preview) && !preview.contains(node),
      })
      this.abort.signal.throwIfAborted()
      canvas.width = thumbnail.width
      canvas.height = thumbnail.height
      canvas.getContext('2d')?.drawImage(thumbnail, 0, 0)
      thumbnail.width = thumbnail.height = 0
    } finally {
      preview.remove()
    }
  }

  async getPageText(page: number): Promise<string> {
    checkPage(page, this.pageCount)
    const cached = this.texts.get(page)
    if (cached !== undefined) return cached
    const text = slideText(this.deck!.slides[page - 1]!)
    this.texts.set(page, text)
    return text
  }

  search(keyword: string, options?: SearchOptions): Promise<number[]> {
    return searchPages(this, keyword, options)
  }

  getUnsupported(page: number): UnsupportedStat[] {
    checkPage(page, this.pageCount)
    return unsupportedElements(this.deck!.slides[page - 1]!)
  }
  async destroy(): Promise<void> {
    this.abort.abort()
    this.texts.clear()
    this.deck = undefined
  }
}
