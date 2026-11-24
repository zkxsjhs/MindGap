// markdown-it 在普通链接前识别学习引用，目标消失时仍保留可读提示。
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import type { NoteAnchor, Snippet, StudyFile } from '../../types/models'

type LinkTarget = Pick<StudyFile, 'id' | 'name' | 'pageCount'>
type CodeTarget = Pick<Snippet, 'id' | 'title'>
interface Target {
  href: string
  text: string
}
const syntax = /^\[\[(slide|snippet):([^\]#\s]+)(?:#(\d+))?\]\]/

function slideTarget(files: LinkTarget[], id: string, page: number): Target | null {
  const file = files.find((item) => item.id === id)
  if (!file || !Number.isInteger(page) || page < 1 || page > file.pageCount) return null
  return {
    href: '#/reader/' + encodeURIComponent(id) + '?page=' + page,
    text: file.name + ' · 第 ' + page + ' 页',
  }
}

function referencePlugin(md: MarkdownIt, files: LinkTarget[], snippets: CodeTarget[]) {
  md.inline.ruler.before('link', 'study-reference', (state, silent) => {
    const match = syntax.exec(state.src.slice(state.pos, state.posMax))
    if (!match) return false
    if (!silent) {
      const snippet = snippets.find((item) => item.id === match[2])
      let target: Target | null = null
      if (match[1] === 'slide') target = slideTarget(files, match[2], Number(match[3]))
      else if (snippet && !match[3])
        target = { href: '#/snippets?id=' + encodeURIComponent(snippet.id), text: snippet.title }
      const token = state.push('study-reference', '', 0)
      token.content = target?.text ?? '已失效'
      token.attrSet('href', target?.href ?? '')
    }
    state.pos += match[0].length
    return true
  })
  md.renderer.rules['study-reference'] = (tokens, index) => {
    const label = md.utils.escapeHtml(tokens[index].content)
    const href = tokens[index].attrGet('href')
    if (!href) return '<span class="ref-chip ref-missing">已失效</span>'
    return '<a class="ref-chip" href="' + md.utils.escapeHtml(href) + '">' + label + '</a>'
  }
}

export function renderNote(text: string, files: LinkTarget[], snippets: CodeTarget[]): string {
  const md = new MarkdownIt({ html: false, breaks: true, linkify: false })
  md.use(referencePlugin, files, snippets)
  return DOMPurify.sanitize(md.render(text))
}

export function anchorLabel(anchor: NoteAnchor, files: LinkTarget[]): string {
  return files.some((file) => file.id === anchor.fileId)
    ? '第 ' + anchor.page + ' 页'
    : '课件已删除'
}
