// markdown-it 在普通链接前识别学习引用，目标消失时仍保留可读提示。
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import { highlight, escapeHtml } from '../../services/highlight'
import type { NoteAnchor, Snippet, StudyFile } from '../../../shell/types/models'

type LinkTarget = Pick<StudyFile, 'id' | 'name' | 'pageCount'>
type CodeTarget = Pick<Snippet, 'id' | 'title'>
interface Target {
  href: string
  text: string
}
const syntax = /^\[\[(slide|snippet):([^\]#\s]+)(?:#(\d+))?\]\]/

function slideTarget(files: LinkTarget[], id: string, page: number): Target | null {
  const file = files.find((item) => item.id === id)
  if (!file || !Number.isSafeInteger(page) || page < 1 || (file.pageCount && page > file.pageCount))
    return null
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
        target = { href: '#/snippets/' + encodeURIComponent(snippet.id), text: snippet.title }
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

// - [ ] 任务列表：把列表项开头的 [ ] / [x] 渲染成只读复选框
function taskListPlugin(md: MarkdownIt) {
  md.core.ruler.after('inline', 'study-tasks', (state) => {
    const tokens = state.tokens
    for (let i = 2; i < tokens.length; i++) {
      const inline = tokens[i]
      if (inline.type !== 'inline' || tokens[i - 1].type !== 'paragraph_open') continue
      if (tokens[i - 2].type !== 'list_item_open') continue
      const first = inline.children?.[0]
      const match = first?.type === 'text' ? /^\[([ xX])\]\s+/.exec(first.content) : null
      if (!first || !match) continue
      first.content = first.content.slice(match[0].length)
      const done = match[1] !== ' '
      const box = new state.Token('html_inline', '', 0)
      box.content =
        '<span class="task-box' +
        (done ? ' done' : '') +
        '" role="img" aria-label="' +
        (done ? '已完成' : '未完成') +
        '"></span>'
      inline.children!.unshift(box)
      tokens[i - 2].attrJoin('class', 'task')
    }
  })
}

export function renderNote(text: string, files: LinkTarget[], snippets: CodeTarget[]): string {
  const md = new MarkdownIt({
    html: false,
    breaks: true,
    linkify: false,
    highlight(code, lang) {
      const html = lang ? highlight(code, lang) : null
      return '<pre class="code"><code>' + (html ?? escapeHtml(code)) + '</code></pre>'
    },
  })
  md.use(referencePlugin, files, snippets)
  md.use(taskListPlugin)
  return DOMPurify.sanitize(md.render(text))
}

export function anchorLabel(anchor: NoteAnchor, files: LinkTarget[]): string {
  return files.some((file) => file.id === anchor.fileId)
    ? '第 ' + anchor.page + ' 页'
    : '课件已删除'
}
