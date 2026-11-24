// 用固定时钟和本地响应验证取消、重试、JSON 校验和分块，不发送真实密钥。
import { describe, it, expect, vi, afterEach } from 'vitest'
import cases from '../../shared/test-cases.json'
import { extractJson, textField } from '../src/core/validate'
import { buildContext, summarizeLongText } from '../src/core/ai-context'
import { MockProvider } from '../src/ai/mockProvider'
import { OpenAICompatibleProvider } from '../src/ai/openaiCompatible'
import { seed } from '../src/services/seed'
import { prompt } from '../src/ai/prompts'
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('AI 材料与结果', () => {
  for (const test of cases.extractJson)
    it(test.input, () => {
      if (test.valid) expect(extractJson(test.input)).toBeDefined()
      else expect(() => extractJson(test.input)).toThrow('返回格式')
    })
  it('忽略字符串里的括号并按字段校验', () => {
    expect(textField(extractJson('前言 {"title":"嵌套 } [ 符号"}'), 'title')).toBe('嵌套 } [ 符号')
    expect(() => textField({ title: 42 }, 'title')).toThrow()
  })
  it('按当前材料截断，保留选项边界', () => {
    expect(
      buildContext('slide', { text: '字'.repeat(3100), neighbors: ['邻页'] })[0].text,
    ).toHaveLength(3006)
    expect(buildContext('code', { code: 'a\n'.repeat(301) })[0].text).toContain('已截断')
    expect(buildContext('note', { content: '记'.repeat(6100) })[0].text).toContain('已截断')
  })
  it('总结按 6000 字分块后合并', async () => {
    async function* pages() {
      yield '页'.repeat(12600)
    }
    const sizes: number[] = []
    const progress: number[] = []
    const result = await summarizeLongText(
      pages(),
      async (s) => {
        sizes.push(s.length)
        return '摘要'
      },
      (n) => progress.push(n),
      new AbortController().signal,
    )
    expect(sizes.slice(0, 3)).toEqual([6000, 6000, 601])
    expect(progress).toEqual([1, 2, 3])
    expect(result).toBe('摘要')
  })
  it('取消正在等待的 Mock 请求', async () => {
    const controller = new AbortController()
    const waiting = new MockProvider().chat({
      task: 'chat',
      messages: [],
      signal: controller.signal,
    })
    controller.abort()
    await expect(waiting).rejects.toThrow()
  })
  it('限频只重试一次，直接连接只向选择的地址发请求', async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: '完成' } }] }))
    vi.stubGlobal('fetch', fetchMock)
    const provider = new OpenAICompatibleProvider({
      ...seed.aiSettings,
      apiKey: 'local-test-only',
      model: 'fixture',
    })
    const waiting = provider.chat({
      task: 'chat',
      messages: [],
      signal: new AbortController().signal,
    })
    await vi.advanceTimersByTimeAsync(601)
    expect(await waiting).toBe('完成')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.deepseek.com/chat/completions')
  })
  it('流式响应支持最后一行没有换行', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            'data: {"choices":[{"delta":{"content":"你"}}]}\n\ndata: {"choices":[{"delta":{"content":"好"}}]}',
          ),
        ),
    )
    const p = new OpenAICompatibleProvider({
      ...seed.aiSettings,
      apiKey: 'local-test-only',
      model: 'fixture',
    })
    const chunks: string[] = []
    expect(
      await p.chatStream(
        { task: 'chat', messages: [], signal: new AbortController().signal },
        (t) => chunks.push(t),
      ),
    ).toBe('你好')
    expect(chunks).toEqual(['你', '好'])
  })
  it('请求只附带已选材料', () => {
    const messages = prompt('explainSlide', '解释', ['保留材料'], seed.aiSettings.prefs)
    expect(messages[0].content).toContain('分级提示')
    expect(messages[1].content).toBe('解释\n\n保留材料')
  })
})
