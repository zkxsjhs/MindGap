// AI 回答的安全 Markdown 渲染：禁止原始 HTML，代码块带高亮，再经 DOMPurify 过滤。
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import { highlight, escapeHtml } from './highlight'

const md: MarkdownIt = new MarkdownIt({
  html: false,
  breaks: true,
  linkify: true,
  highlight(code, lang) {
    const html = lang ? highlight(code, lang) : null
    return '<pre class="code"><code>' + (html ?? escapeHtml(code)) + '</code></pre>'
  },
})

export function renderMarkdown(text: string): string {
  return DOMPurify.sanitize(md.render(text), { ADD_ATTR: ['target'] })
}
