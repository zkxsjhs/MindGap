// 保护原笔记/代码的未发送部分，核对代理与 Key 的目的地址。
import { expect, it } from 'vitest'
import { prepareDraft } from '../src/ai/execute'
import { endpoint, isLocalUrl, normalizeBaseUrl } from '../src/ai/endpoint'
import { proxyTarget } from '../server/aiProxy.mjs'
it('写回预览保留未发给模型的第 301 行', () => {
  const code = Array.from({ length: 301 }, (_, i) => String(i + 1)).join('\n')
  const changed = prepareDraft('commentCode', { code: '第一部分\n【已截断】' }, { code })
  expect(changed.body).toBe('第一部分\n301')
})
it('写回预览保留第 6001 字以后的原稿', () => {
  const content = '原'.repeat(6000) + '原稿末段'
  expect(prepareDraft('polishNote', { title: '题', content: '已整理' }, { content }).body).toBe(
    '已整理原稿末段',
  )
})
it('只接受 HTTPS 或本机 HTTP 的模型地址，带查询参数或账号的地址一律拒绝', () => {
  expect(endpoint('https://a.example/v1/')).toBe('https://a.example/v1')
  expect(endpoint('http://localhost:11434/v1')).toBe('http://localhost:11434/v1')
  expect(endpoint('http://a.example/v1')).toBe('')
  expect(endpoint('https://a.example/v1?token=example')).toBe('')
  expect(endpoint('https://user:pass@a.example/v1')).toBe('')
  expect(isLocalUrl('http://127.0.0.1:1234/v1')).toBe(true)
  expect(isLocalUrl('https://api.deepseek.com')).toBe(false)
})
it('把误填的完整接口地址还原为 Base URL', () => {
  expect(normalizeBaseUrl(' https://api.example.com/v1/chat/completions/ ')).toBe(
    'https://api.example.com/v1',
  )
  expect(normalizeBaseUrl('https://api.example.com/v1///')).toBe('https://api.example.com/v1')
})
it('本机转发与浏览器使用同一套目标地址规则', () => {
  for (const url of [
    'https://a.example/v1/',
    'http://localhost:11434/v1',
    'http://a.example/v1',
    'https://a.example/v1#x',
    'ftp://a.example',
    '',
  ])
    expect(proxyTarget(url)).toBe(endpoint(url))
})
