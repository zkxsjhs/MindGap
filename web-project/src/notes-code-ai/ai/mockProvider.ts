// 体验模式：回复来自本机的固定示例，不联网、不需要密钥；写入任务使用与真实服务相同的字段校验。
import type { AiProvider, RequestData } from './provider'
import { delay } from './provider'
import { extractJson } from '../core/extractJson'
const samples: Record<string, string> = {
  chat: '可以先选定一个概念，用一句话给它下定义，再写一个能验证定义的小例子。你希望从哪个概念开始？',
  explainSlide:
    '**读页方法**\n\n先找定义中的限制条件，再对照图示检查一个具体输入。最后合上课件，复述每一步为什么成立。',
  summarizeDeck:
    '**复习提纲**\n\n1. 列出材料中给出的核心定义。\n2. 顺着示例写出输入和中间状态。\n3. 用一个边界情况检查结论。',
  askDeck: '先在附带材料中圈出题目对应的术语，再对照相邻概念。请试着用一个输入说明这条规则。',
  summarizeNote:
    '**笔记摘要**\n\n按「定义 → 例子 → 检验」复习。优先找出正文里仍需要举例说明的条件。',
  outlineNote: '## 复习提纲\n1. 核心概念\n2. 对应示例\n3. 边界条件与常见错误',
  quizFromNote:
    '1. 你能用一句话讲清这个概念吗？\n2. 换一组输入后，哪些步骤会变化？\n3. 哪个边界例子可以反驳错误理解？',
  explainCode: '先标出输入和返回值。跟踪最小输入经过每条分支后的状态，然后对照循环的终止条件。',
  reviewCode:
    '- 检查空输入时的返回值。\n- 用单元素输入跟踪循环边界。\n- 确认函数是否修改调用方的数据。',
  analyzeComplexity:
    '把输入规模记为 n，数一数基本操作随 n 增长的次数。单层遍历通常为 O(n)，具体结论需结合循环范围。',
}
export class MockProvider implements AiProvider {
  constructor(private fail = false) {}
  async chat(r: RequestData) {
    await delay(750, r.signal)
    if (this.fail) throw new Error('模拟请求失败。这是体验模式下的出错演示，可在设置中关闭。')
    const source = r.messages.at(-1)?.content.split('\n\n').slice(1).join('\n\n') || ''
    if (r.task === 'slideToNote' || r.task === 'polishNote')
      return JSON.stringify({
        title: r.task === 'slideToNote' ? '本页学习笔记' : '笔记整理',
        content:
          '## 主要内容\n' +
          (source || '补充本页要点') +
          '\n\n## 复习问题\n可以用哪个例子检验这个概念？',
      })
    if (r.task === 'commentCode') {
      if (!source.trim()) throw new Error('请先勾选需要注释的代码。')
      const marker = r.language?.toLowerCase() === 'python' ? '#' : '//'
      return JSON.stringify({
        code: marker + ' 复习时用一组输入跟踪下列操作，并核对边界情况。\n' + source,
      })
    }
    if (r.task === 'parseTimetable') return JSON.stringify({ text: source.trim() })
    return samples[r.task] || samples.chat
  }
  // 体验模式也逐字输出，和真实服务的流式效果一致
  async chatStream(r: RequestData, onToken: (text: string) => void) {
    const result = await this.chat(r)
    for (let i = 0; i < result.length; i += 3) {
      await delay(16, r.signal)
      onToken(result.slice(i, i + 3))
    }
    return result
  }
  async chatJson(r: RequestData) {
    return extractJson(await this.chat(r))
  }
}
