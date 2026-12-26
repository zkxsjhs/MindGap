// PPTX 页面元素支持情况：统计当前页无法完整显示的元素（类型与数量），并生成给用户的中文摘要。
import type { Element as SlideElement, Slide } from 'pptxtojson'

export interface UnsupportedStat {
  // pptxtojson 的元素类型：chart / diagram / math / video / audio / group / image（外链）
  type: string
  label: string
  count: number
}

// 类型 → 提示里显示的中文名；未列出的类型直接用类型名
const LABELS: Record<string, string> = {
  chart: '图表',
  diagram: 'SmartArt 图示',
  math: '公式',
  video: '视频',
  audio: '音频',
  group: '组合图形',
  image: '外部图片',
}

// addContent 能真正绘制出来的类型；其余按占位处理
const DRAWN = new Set(['text', 'image', 'table'])

// 与 base64 内嵌图一致的判定：外部链接图片不会绘制
function isEmbeddedImage(node: SlideElement): boolean {
  return /^data:image\/(?:jpeg|png|gif|webp|bmp);base64,/i.test(
    (node as { base64?: string }).base64 ?? '',
  )
}

export function unsupportedElements(slide: Slide): UnsupportedStat[] {
  const counts = new Map<string, number>()
  function visit(node: SlideElement): void {
    // 组合图形整组都不绘制，子元素不再重复计数
    if (node.type === 'group') {
      counts.set('group', (counts.get('group') ?? 0) + 1)
      return
    }
    if (DRAWN.has(node.type)) {
      if (node.type === 'image' && !isEmbeddedImage(node))
        counts.set('image', (counts.get('image') ?? 0) + 1)
      return
    }
    counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
  }
  for (const node of [...slide.layoutElements, ...slide.elements]) visit(node)
  return [...counts].map(([type, count]) => ({ type, label: LABELS[type] ?? type, count }))
}

// 「2 个图表、1 个视频」这样的摘要，用于页内提示
export function formatUnsupported(stats: UnsupportedStat[]): string {
  return stats.map((s) => s.count + ' 个' + s.label).join('、')
}
