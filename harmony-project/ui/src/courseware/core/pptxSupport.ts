// PPTX 页面元素支持情况：统计当前页无法完整显示的元素（类型与数量），并生成给用户的中文摘要。
import type { Element as SlideElement, Slide } from 'pptxtojson'

export interface UnsupportedStat {
  // pptxtojson 的元素类型：chart / diagram / math / video / audio / group / image（外链）
  type: string
  label: string
  count: number
}

const LABELS: Record<string, string> = {
  chart: '图表',
  diagram: 'SmartArt 图示',
  math: '公式',
  video: '视频',
  audio: '音频',
  group: '组合图形',
  image: '外部图片',
  shape: '复杂图形',
}

export function elementLabel(type: string): string {
  return LABELS[type] ?? '特殊元素'
}

export function canRenderShape(type: string): boolean {
  return ['rect', 'roundRect', 'ellipse', 'textBox', ''].includes(type)
}

export function isEmbeddedImage(base64: string): boolean {
  return /^data:image\/(?:jpeg|png|gif|webp|bmp);base64,/i.test(base64)
}

export function unsupportedElements(slide: Slide): UnsupportedStat[] {
  const counts = new Map<string, number>()
  function visit(node: SlideElement): void {
    if (node.type === 'text' || node.type === 'table') return
    if (node.type === 'image' && isEmbeddedImage(node.base64)) return
    if (node.type === 'shape' && canRenderShape(node.shapType)) return
    counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
  }
  for (const node of [...slide.layoutElements, ...slide.elements]) visit(node)
  return [...counts].map(([type, count]) => ({ type, label: elementLabel(type), count }))
}

// 「2 个图表、1 个视频」这样的摘要，用于页内提示
export function formatUnsupported(stats: UnsupportedStat[]): string {
  return stats.map((s) => s.count + ' 个' + s.label).join('、')
}
