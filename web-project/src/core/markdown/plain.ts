// 把 Markdown 正文压成一行纯文本，用于列表摘要和自动标题。
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, ' [代码] ')
    .replace(/\[\[(slide|snippet):[^\]]*\]\]/g, (_, kind: string) =>
      kind === 'slide' ? ' [课件页] ' : ' [代码] ',
    )
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/gm, '')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// 没写标题时，用正文第一行非空文字当标题
export function titleFromContent(markdown: string, max = 30): string {
  const line = markdown.split('\n').find((row) => plainText(row))
  const text = line ? plainText(line) : ''
  return text.length > max ? text.slice(0, max) + '…' : text
}
