// 文本框编辑助手：在光标处插入、包裹选区、给选中的每一行加前缀、缩进。
// 优先用浏览器的 insertText 命令修改文字，这样 Ctrl+Z 仍然可以撤销；不支持时直接改值。
import { nextTick, type Ref } from 'vue'

export function useTextEdit(el: Ref<HTMLTextAreaElement | null | undefined>, text: Ref<string>) {
  function select(start: number, end: number) {
    void nextTick(() => {
      const area = el.value
      if (!area) return
      area.focus()
      area.setSelectionRange(start, end)
    })
  }
  // 把 [from, to) 换成 piece，然后选中 [selStart, selEnd)
  function replace(from: number, to: number, piece: string, selStart: number, selEnd = selStart) {
    const area = el.value
    const original = text.value
    let done = false
    if (area && typeof document !== 'undefined' && typeof document.execCommand === 'function') {
      try {
        area.focus()
        area.setSelectionRange(from, to)
        done = piece
          ? document.execCommand('insertText', false, piece)
          : from === to || document.execCommand('delete')
        // 某些环境命令“成功”但内容没变，以实际值为准
        if (done && area.value !== text.value) text.value = area.value
        if (done && area.value.slice(from, from + piece.length) !== piece) done = false
      } catch {
        done = false
      }
    }
    if (!done) text.value = original.slice(0, from) + piece + original.slice(to)
    select(selStart, selEnd)
  }
  function range() {
    const area = el.value
    const value = text.value
    if (!area) return { value, start: value.length, end: value.length }
    return { value, start: area.selectionStart, end: area.selectionEnd }
  }
  function lineBounds(value: string, start: number, end: number) {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const nextBreak = value.indexOf('\n', end > start ? end - 1 : end)
    return { lineStart, lineEnd: nextBreak < 0 ? value.length : nextBreak }
  }
  // 包裹选区，例如 **粗体**；没有选中文字时插入占位文字并选中它
  function wrap(before: string, after = before, placeholder = '') {
    const { value, start, end } = range()
    const picked = value.slice(start, end) || placeholder
    replace(
      start,
      end,
      before + picked + after,
      start + before.length,
      start + before.length + picked.length,
    )
  }
  // 在选中的每一行前加前缀；所有行都已有该前缀时则移除
  function prefixLines(prefix: string) {
    const { value, start, end } = range()
    const { lineStart, lineEnd } = lineBounds(value, start, end)
    const lines = value.slice(lineStart, lineEnd).split('\n')
    const all = lines.every((line) => line.startsWith(prefix))
    const changed = lines
      .map((line) => (all ? line.slice(prefix.length) : prefix + line))
      .join('\n')
    if (start === end && lines.length === 1) {
      const caret = Math.max(lineStart, start + (all ? -prefix.length : prefix.length))
      replace(lineStart, lineEnd, changed, caret)
    } else replace(lineStart, lineEnd, changed, lineStart, lineStart + changed.length)
  }
  // 在光标处插入；block 为真时保证插入内容独占一段
  function insert(snippet: string, block = false) {
    const { value, start, end } = range()
    let piece = snippet
    if (block) {
      const before = value.slice(0, start)
      if (before && !before.endsWith('\n\n'))
        piece = (before.endsWith('\n') ? '\n' : '\n\n') + piece
      if (!value.slice(end).startsWith('\n')) piece += '\n'
    }
    replace(start, end, piece, start + piece.length)
  }
  // Tab / Shift+Tab 缩进或取消缩进（代码编辑器使用）
  function indent(outdent = false, unit = '  ') {
    const { value, start, end } = range()
    if (!outdent && start === end) {
      replace(start, end, unit, start + unit.length)
      return
    }
    const { lineStart, lineEnd } = lineBounds(value, start, end)
    const lines = value.slice(lineStart, lineEnd).split('\n')
    let firstShift = 0
    const changed = lines
      .map((line, i) => {
        if (!outdent) {
          if (i === 0) firstShift = unit.length
          return unit + line
        }
        const lead = line.startsWith('\t') ? 1 : (line.match(/^ +/)?.[0].length ?? 0)
        const cut = Math.min(lead, line.startsWith('\t') ? 1 : unit.length)
        if (i === 0) firstShift = -cut
        return line.slice(cut)
      })
      .join('\n')
    if (changed === value.slice(lineStart, lineEnd)) return
    if (start === end) replace(lineStart, lineEnd, changed, Math.max(lineStart, start + firstShift))
    else replace(lineStart, lineEnd, changed, lineStart, lineStart + changed.length)
  }
  // 回车时延续上一行的缩进；listAware 时列表项自动续写项目符号，空项再回车结束列表
  function newline(listAware = false, extra = '') {
    const { value, start, end } = range()
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const line = value.slice(lineStart, start)
    const indentText = line.match(/^[ \t]*/)?.[0] ?? ''
    let carry = indentText
    if (listAware) {
      const list = line.match(/^([ \t]*)([-*+] \[[ xX]\] |[-*+] |(\d+)\. )(.*)$/)
      if (list) {
        if (!list[4].trim()) {
          replace(lineStart, start, '', lineStart)
          return true
        }
        carry =
          list[1] + (list[3] ? Number(list[3]) + 1 + '. ' : list[2].replace(/\[[xX]\]/, '[ ]'))
      } else if (!indentText) return false
    }
    const piece = '\n' + carry + extra
    replace(start, end, piece, start + piece.length)
    return true
  }
  return { wrap, prefixLines, insert, indent, newline }
}
