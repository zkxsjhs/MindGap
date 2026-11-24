// @vitest-environment jsdom
// 验证页码、查找、画布淘汰和 PPTX 文字清理，浏览器绘制另用 reader-smoke 验证。
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as thumbnailRenderer from 'html2canvas'
import { checkPage, searchPages, type ReaderEngine } from '../src/reader-core/engine'
import { Lru } from '../src/reader-core/lru'
import { PptxEngine } from '../src/reader-core/pptxEngine'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { parse } from 'pptxtojson/dist/index.js'
import { renderSlide } from '../src/reader-core/slideRenderer'
vi.mock('html2canvas', { spy: true })

describe('阅读器契约', () => {
  it('鸿蒙 rawfile 的演示清单和二进制与共享源逐字节一致', async () => {
    for (const file of ['seed.json', 'files/structures.pdf', 'files/networks.pptx']) {
      const shared = await readFile(path.resolve('../shared/mock', file))
      const mobile = await readFile(
        path.resolve('../harmony-project/entry/src/main/resources/rawfile', file),
      )
      expect(mobile.equals(shared)).toBe(true)
    }
  })
  it('拒绝越界和非整数页码', () => {
    for (const n of [-1, 0, 1.5, 5, NaN]) expect(() => checkPage(n, 4)).toThrow('页码')
    expect(() => checkPage(4, 4)).not.toThrow()
  })
  it('搜索忽略大小写，空关键字不读取文档', async () => {
    const engine = {
      pageCount: 3,
      getPageText: async (i: number) => ['Vue', '', 'VUE'][i - 1]!,
    } as ReaderEngine
    expect(await searchPages(engine, ' vue ')).toEqual([1, 3])
    expect(await searchPages(engine, '  ')).toEqual([])
  })
  it('访问过的页排在末尾，超过八页先释放最旧画布', () => {
    const released: number[] = []
    const pages = new Lru<number, number>(8, (page) => released.push(page))
    for (let i = 1; i <= 8; i++) pages.set(i, i)
    pages.get(1)
    pages.set(9, 9)
    expect(released).toEqual([2])
    expect(pages.get(1)).toBe(1)
    pages.clear()
    expect(released).toHaveLength(9)
  })
})

describe('原创网络课件', () => {
  let engine: PptxEngine
  beforeEach(async () => {
    const bytes = await readFile(path.resolve('../shared/mock/files/networks.pptx'))
    engine = new PptxEngine()
    await engine.open(Uint8Array.from(bytes).buffer)
  })
  it('解析三页并提取中文、地址和匹配页码', async () => {
    expect(engine.pageCount).toBe(3)
    expect(await engine.getPageText(2)).toContain('同网段判断')
    expect(await engine.search('198.51.100.8')).toEqual([3])
    await engine.destroy()
    await expect(engine.getPageText(1)).rejects.toThrow('页码')
  })
  it('在模拟 DOM 中按容器宽度等比例绘制', async () => {
    const container = document.createElement('div')
    container.dataset.width = '320'
    await engine.renderPage(3, container, 1.5)
    expect(container.firstElementChild?.getAttribute('style')).toContain('480px')
    expect(container.textContent).toContain('下一跳与默认网关')
    await engine.destroy()
  })
  it('离线缩略图只克隆当前课件，跳过页面资源链接和应用外壳', async () => {
    const target = document.createElement('canvas')
    vi.spyOn(target, 'getContext').mockReturnValue(null)
    const css = document.head.appendChild(document.createElement('link'))
    const shell = document.body.appendChild(document.createElement('main'))
    const renderer = vi
      .mocked(thumbnailRenderer.default)
      .mockImplementationOnce(async (preview, options) => {
        expect(options?.ignoreElements?.(css)).toBe(true)
        expect(options?.ignoreElements?.(shell)).toBe(true)
        expect(options?.ignoreElements?.(document.body)).toBe(false)
        expect(options?.ignoreElements?.(preview.firstElementChild!)).toBe(false)
        return document.createElement('canvas')
      })
    try {
      await engine.renderThumbnail(1, target)
      expect(renderer).toHaveBeenCalledOnce()
    } finally {
      renderer.mockRestore()
      css.remove()
      shell.remove()
      await engine.destroy()
    }
  })
})

it('PPTX 富文本仅保留指定排版属性，外部图片与事件不会进入页面', async () => {
  const content =
    '<p style="text-align:center;background-image:url(https://invalid.test/x)"><span style="font-size:16pt;color:red" onclick="bad()">示例文本</span><img src="https://invalid.test/pic"><script>bad()</script></p>'
  const bytes = await readFile(path.resolve('../shared/mock/files/networks.pptx'))
  const { slides } = await parse(Uint8Array.from(bytes).buffer)
  const slide = slides[0]!
  const sample = slide.elements.find((node) => node.type === 'text' || node.type === 'shape')
  if (!sample) throw new Error('测试课件缺少文本框')
  sample.content = content
  slide.elements = [
    sample,
    {
      type: 'image',
      top: 50,
      left: 0,
      width: 100,
      height: 30,
      base64: 'https://invalid.test/img',
      id: 'picture',
      ref: '',
      blob: '',
      rotate: 0,
      isFlipH: false,
      isFlipV: false,
      order: 1,
      geom: 'rect',
      borderColor: '',
      borderWidth: 0,
      borderType: 'solid',
      borderStrokeDasharray: '',
    },
  ]
  const page = renderSlide(slide, { width: 120, height: 90 }, 320)
  expect(page.textContent).toContain('示例文本')
  expect(page.querySelectorAll('script, img, [onclick]')).toHaveLength(0)
  expect(page.innerHTML).not.toContain('invalid.test')
  expect(page.querySelector('span')?.style.fontSize).toBe('16pt')
})
