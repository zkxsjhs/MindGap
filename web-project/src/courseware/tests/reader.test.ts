// @vitest-environment jsdom
// 验证页码、查找、画布淘汰和 PPTX 文字清理，浏览器绘制另用 reader-smoke 验证。
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as thumbnailRenderer from 'html2canvas'
import { checkPage, searchPages, type ReaderEngine } from '../reader-core/engine'
import { Lru } from '../reader-core/lru'
import { PptxEngine } from '../reader-core/pptxEngine'
import shared from '../../../../shared/mock/seed.json'
import { seed as mobile } from '../../../../harmony-project/ui/src/shell/services/seed'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { parse } from 'pptxtojson/dist/index.js'
import type { Slide } from 'pptxtojson'
import { renderSlide } from '../reader-core/slideRenderer'
import { unsupportedElements, formatUnsupported, type UnsupportedStat } from '../core/pptxSupport'
vi.mock('html2canvas', { spy: true })

describe('阅读器契约', () => {
  it('鸿蒙书桌的初始学习数据与共享源一致', () => {
    const { semester, courses, timerSettings, timerState, sessions, files, notes, snippets } =
      shared
    expect(mobile).toStrictEqual({
      semester,
      courses,
      timerSettings,
      timerState,
      sessions,
      files,
      notes,
      snippets,
    })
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
  it('逐页回调进度：已搜索页数、总数与已命中的页码，空关键字不回调', async () => {
    const engine = {
      pageCount: 5,
      getPageText: async (i: number) => (i % 2 ? '目标' + i : '无关内容'),
    } as ReaderEngine
    const marks: string[] = []
    const hits = await searchPages(engine, '目标', {
      onProgress: (p) => marks.push(p.searched + '/' + p.total + ':' + p.hits.join(',')),
    })
    expect(hits).toEqual([1, 3, 5])
    expect(marks[0]).toBe('0/5:')
    expect(marks).toContain('3/5:1,3')
    expect(marks[marks.length - 1]).toBe('5/5:1,3,5')
    expect(marks).toHaveLength(6)
    expect(await searchPages(engine, '  ', { onProgress: () => marks.push('空') })).toEqual([])
    expect(marks).toHaveLength(6)
  })
  it('取消后立刻停止，不再读取后续页，已搜到的命中通过进度保留', async () => {
    const read: number[] = []
    const engine = {
      pageCount: 200,
      getPageText: async (i: number) => {
        read.push(i)
        return '第' + i + '页正文'
      },
    } as ReaderEngine
    const controller = new AbortController()
    const seen: number[] = []
    const run = searchPages(engine, '第2页', {
      signal: controller.signal,
      onProgress: (p) => seen.push(...p.hits),
    })
    controller.abort()
    await expect(run).rejects.toThrow()
    expect(read.length).toBeLessThan(200)
    expect(read[0]).toBe(1)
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

describe('测试用网络课件', () => {
  let engine: PptxEngine
  beforeEach(async () => {
    const bytes = await readFile(path.resolve('tests/fixtures/networks.pptx'))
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

describe('PPTX 支持情况统计', () => {
  it('图表、视频、组合图形与外链图片计入占位，内嵌图与文本不计入', () => {
    const slide = {
      elements: [
        { type: 'chart' },
        { type: 'chart' },
        { type: 'video' },
        { type: 'text', content: '正文' },
        { type: 'group', elements: [{ type: 'math' }] },
        { type: 'image', base64: 'https://invalid.test/pic' },
        { type: 'image', base64: 'data:image/png;base64,AAAA' },
      ],
      layoutElements: [],
    } as unknown as Slide
    const stats = unsupportedElements(slide)
    expect(stats.map((s) => s.type)).toEqual(['chart', 'video', 'group', 'image'])
    expect(stats[0].label).toBe('图表')
    expect(stats[0].count).toBe(2)
  })
  it('摘要文案按数量拼接类型名', () => {
    const stats: UnsupportedStat[] = [
      { type: 'chart', label: '图表', count: 2 },
      { type: 'video', label: '视频', count: 1 },
    ]
    expect(formatUnsupported(stats)).toBe('2 个图表、1 个视频')
    expect(formatUnsupported([])).toBe('')
  })
  it('控制器在每页渲染后回调占位统计', async () => {
    const { ReaderController } = await import('../reader-core/controller')
    const stats = [{ type: 'chart', label: '图表', count: 1 }]
    const engine = {
      pageCount: 2,
      renderPage: async () => {},
      getPageText: async () => '第 N 页',
      getUnsupported: (page: number) => (page === 1 ? stats : []),
      destroy: async () => {},
    } as unknown as ReaderEngine
    const received: number[] = []
    const controller = new ReaderController({ onUnsupported: (s) => received.push(s.length) })
    controller.engine = engine
    const container = document.createElement('div')
    await controller.show(1, container)
    expect(received).toEqual([1])
    await controller.show(2, container)
    expect(received).toEqual([1, 0])
  })
})

it('PPTX 富文本仅保留指定排版属性，外部图片与事件不会进入页面', async () => {
  const content =
    '<p style="text-align:center;background-image:url(https://invalid.test/x)"><span style="font-size:16pt;color:red" onclick="bad()">示例文本</span><img src="https://invalid.test/pic"><script>bad()</script></p>'
  const bytes = await readFile(path.resolve('tests/fixtures/networks.pptx'))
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
