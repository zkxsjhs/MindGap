// 保护原笔记/代码的未发送部分，核对代理与 Key 的目的地址。
import { expect, it } from 'vitest'
import { prepareDraft } from '../src/ai/execute'
import { endpoint, proxyError } from '../src/ai/endpoint'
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
it('开发代理的域名与 API 根路径必须都一致', () => {
  expect(proxyError('https://a.example/v1/', 'https://a.example/v1')).toBe('')
  expect(proxyError('https://a.example/v1', 'https://a.example/other')).toContain('不一致')
  expect(proxyError('https://a.example/v1', 'https://b.example/v1')).toContain('不一致')
  expect(endpoint('https://a.example/v1?token=example')).toBe('')
})
