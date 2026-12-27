// 代码高亮：只注册常用语言，未知语言按纯文本显示。代码库与笔记共用。
import hljs from 'highlight.js/lib/core'
import c from 'highlight.js/lib/languages/c'
import cpp from 'highlight.js/lib/languages/cpp'
import python from 'highlight.js/lib/languages/python'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import java from 'highlight.js/lib/languages/java'
import go from 'highlight.js/lib/languages/go'
import rust from 'highlight.js/lib/languages/rust'
import sql from 'highlight.js/lib/languages/sql'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'
import kotlin from 'highlight.js/lib/languages/kotlin'
import csharp from 'highlight.js/lib/languages/csharp'
import DOMPurify from 'dompurify'

const registry = {
  c,
  cpp,
  python,
  javascript,
  typescript,
  java,
  go,
  rust,
  sql,
  xml,
  css,
  bash,
  json,
  kotlin,
  csharp,
}
for (const [name, definition] of Object.entries(registry)) hljs.registerLanguage(name, definition)

// 代码库中可选的语言：显示名 → 高亮器名称
export const languages: { name: string; id: string; ext: string }[] = [
  { name: 'C', id: 'c', ext: 'c' },
  { name: 'C++', id: 'cpp', ext: 'cpp' },
  { name: 'Python', id: 'python', ext: 'py' },
  { name: 'Java', id: 'java', ext: 'java' },
  { name: 'JavaScript', id: 'javascript', ext: 'js' },
  { name: 'TypeScript', id: 'typescript', ext: 'ts' },
  { name: 'ArkTS', id: 'typescript', ext: 'ets' },
  { name: 'Go', id: 'go', ext: 'go' },
  { name: 'Rust', id: 'rust', ext: 'rs' },
  { name: 'C#', id: 'csharp', ext: 'cs' },
  { name: 'Kotlin', id: 'kotlin', ext: 'kt' },
  { name: 'SQL', id: 'sql', ext: 'sql' },
  { name: 'HTML', id: 'xml', ext: 'html' },
  { name: 'CSS', id: 'css', ext: 'css' },
  { name: 'Shell', id: 'bash', ext: 'sh' },
  { name: 'JSON', id: 'json', ext: 'json' },
  { name: '其他', id: '', ext: 'txt' },
]

const aliases: Record<string, string> = {
  'c++': 'cpp',
  js: 'javascript',
  ts: 'typescript',
  ets: 'typescript',
  py: 'python',
  html: 'xml',
  vue: 'xml',
  sh: 'bash',
  shell: 'bash',
  'c#': 'csharp',
  cs: 'csharp',
}

export function languageId(name: string): string {
  const key = name.trim().toLowerCase()
  const known = languages.find((item) => item.name.toLowerCase() === key)
  return known?.id ?? aliases[key] ?? key
}

export function highlight(code: string, language: string): string | null {
  const id = languageId(language)
  if (!id || !hljs.getLanguage(id)) return null
  return DOMPurify.sanitize(hljs.highlight(code, { language: id, ignoreIllegals: true }).value)
}

export function escapeHtml(text: string) {
  return text.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )
}

// 粘贴代码后猜测语言：只在已注册的语言里挑，把握不大时返回空字符串
export function detectLanguage(code: string): string {
  const sample = code.slice(0, 4000)
  if (!sample.trim()) return ''
  if (/^\s*@(Entry|Component|Builder|Observed|Reusable)\b/m.test(sample)) return 'ArkTS'
  const result = hljs.highlightAuto(sample, Object.keys(registry))
  if (!result.language || result.relevance < 5) return ''
  return languages.find((l) => l.id === result.language)?.name ?? ''
}

export function languageExt(name: string): string {
  if (name.toLowerCase() === 'arkts') return 'ets'
  const id = languageId(name)
  return languages.find((l) => l.id === id && l.id)?.ext ?? 'txt'
}

export function languageFromFileName(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? ''
  const map: Record<string, string> = {
    h: 'C',
    hpp: 'C++',
    cc: 'C++',
    cxx: 'C++',
    jsx: 'JavaScript',
    tsx: 'TypeScript',
    mjs: 'JavaScript',
    vue: 'HTML',
    htm: 'HTML',
    yml: '其他',
    md: '其他',
  }
  return map[ext] ?? languages.find((l) => l.ext === ext && l.id)?.name ?? ''
}
