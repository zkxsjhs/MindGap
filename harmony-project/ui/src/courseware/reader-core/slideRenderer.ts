// pptxtojson 的坐标是 pt。先还原整页尺寸，再缩放一次，文字和几何图形始终对齐。
import DOMPurify from 'dompurify'
import type { Element as SlideElement, Slide, Table } from 'pptxtojson'
import { canRenderShape, elementLabel, isEmbeddedImage } from '../core/pptxSupport'

type SlideSize = { width: number; height: number }

function textFragment(html: string): DocumentFragment {
  // template 的内容保持惰性，净化前的图片、链接等不会触发加载或导航。
  const template = document.createElement('template')
  template.innerHTML = html
  const fragment = DOMPurify.sanitize(template.content, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      'p',
      'span',
      'b',
      'i',
      'u',
      'em',
      'strong',
      'br',
      'sup',
      'sub',
      'li',
      'ol',
      'ul',
    ],
    ALLOWED_ATTR: ['style'],
  })
  for (const child of fragment.querySelectorAll<HTMLElement>('*')) {
    const original = child.style.cssText
    child.removeAttribute('style')
    const styles = document.createElement('span').style
    styles.cssText = original
    for (const key of [
      'font-size',
      'font-family',
      'font-weight',
      'font-style',
      'color',
      'text-align',
      'text-decoration-line',
      'line-height',
    ]) {
      child.style.setProperty(key, styles.getPropertyValue(key))
    }
    if (child.tagName === 'P') child.style.margin = '0'
  }
  return fragment
}

function simpleTable(node: Table): HTMLTableElement {
  const table = document.createElement('table')
  table.style.cssText = 'border-collapse:collapse;width:100%;height:100%;table-layout:fixed'
  for (const row of node.data) {
    const tr = table.insertRow()
    for (const cell of row) {
      if (cell.hMerge || cell.vMerge) continue
      const td = tr.insertCell()
      td.style.border = '0.6pt solid #a6adb0'
      td.style.backgroundColor = cell.fillColor || 'transparent'
      td.colSpan = cell.colSpan || 1
      td.rowSpan = cell.rowSpan || 1
      td.append(textFragment(cell.text))
    }
  }
  return table
}

function addContent(box: HTMLElement, node: SlideElement): void {
  if (node.type === 'text' || node.type === 'shape') {
    if (node.type === 'shape' && !canRenderShape(node.shapType)) {
      if (!node.content) box.textContent = '[复杂图形]'
      box.style.border = '1pt dashed #888'
    }
    if (node.fill?.type === 'color') box.style.backgroundColor = node.fill.value
    if (node.type === 'shape' && node.shapType === 'ellipse') box.style.borderRadius = '50%'
    if (node.type === 'shape' && node.shapType === 'roundRect')
      box.style.borderRadius = Math.min(node.height, node.width) / 6 + 'pt'
    if (node.borderWidth)
      box.style.border =
        node.borderWidth + 'pt ' + (node.borderType || 'solid') + ' ' + node.borderColor
    box.style.display = 'flex'
    box.style.flexDirection = 'column'
    box.style.justifyContent = ['mid', 'center', 'ctr'].includes(node.vAlign)
      ? 'center'
      : node.vAlign === 'bottom'
        ? 'flex-end'
        : 'flex-start'
    const inset = node.textInset
    if (inset)
      box.style.padding = [inset.t, inset.r, inset.b, inset.l].map((v) => (v || 0) + 'pt').join(' ')
    box.append(textFragment(node.content || ''))
  } else if (node.type === 'image' && isEmbeddedImage(node.base64)) {
    const img = document.createElement('img')
    img.src = node.base64
    img.alt = '幻灯片内嵌插图'
    img.style.cssText = 'width:100%;height:100%;object-fit:fill'
    box.append(img)
  } else if (node.type === 'table') {
    box.append(simpleTable(node))
  } else {
    box.style.border = '1pt dashed #888'
    box.textContent = '[' + elementLabel(node.type) + ']'
  }
}

export function slideText(slide: Slide): string {
  function collect(node: SlideElement): string {
    if (node.type === 'group') return node.elements.map(collect).join('\n')
    if (node.type === 'text' || node.type === 'shape')
      return textFragment(node.content || '').textContent || ''
    if (node.type === 'table')
      return node.data
        .flat()
        .map((cell) => textFragment(cell.text).textContent)
        .join(' ')
    if (node.type === 'diagram') return node.textList.join(' ')
    if (node.type === 'math') return node.text || node.latex
    return ''
  }
  return [...slide.layoutElements, ...slide.elements].map(collect).filter(Boolean).join('\n')
}

export function renderSlide(slide: Slide, size: SlideSize, width: number): HTMLDivElement {
  const viewport = document.createElement('div')
  viewport.style.cssText = 'position:relative;overflow:hidden'
  viewport.style.width = width + 'px'
  viewport.style.height = (width * size.height) / size.width + 'px'
  const page = document.createElement('div')
  page.style.cssText =
    'position:absolute;inset:0 auto auto 0;transform-origin:top left;color:#222;font-family:Arial,sans-serif'
  page.style.width = size.width + 'pt'
  page.style.height = size.height + 'pt'
  page.style.transform = 'scale(' + width / ((size.width * 96) / 72) + ')'
  page.style.backgroundColor = slide.fill?.type === 'color' ? slide.fill.value : 'white'
  for (const node of [...slide.layoutElements, ...slide.elements]) {
    const box = document.createElement('div')
    box.style.cssText = 'position:absolute;overflow:hidden;box-sizing:border-box'
    for (const key of ['left', 'top', 'width', 'height'] as const) box.style[key] = node[key] + 'pt'
    if ('rotate' in node && node.rotate) box.style.transform = 'rotate(' + node.rotate + 'deg)'
    addContent(box, node)
    page.append(box)
  }
  viewport.append(page)
  return viewport
}
