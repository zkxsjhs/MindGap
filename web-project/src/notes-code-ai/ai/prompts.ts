// Markdown 模板是两端提示词的唯一来源，模板只接收用户勾选的上下文。
import type { AiPreferences } from '../../shell/types/models'
const docs = import.meta.glob('../../../../shared/prompts/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>
export const taskNames = {
  chat: '学习问答',
  explainSlide: '讲解本页',
  summarizeDeck: '总结整份课件',
  slideToNote: '生成页旁笔记',
  askDeck: '就课件提问',
  summarizeNote: '总结笔记',
  polishNote: '润色笔记',
  outlineNote: '整理提纲',
  quizFromNote: '生成自测题',
  explainCode: '解释代码',
  commentCode: '生成代码注释',
  reviewCode: '审查代码',
  analyzeComplexity: '分析复杂度',
  parseTimetable: '解析课表',
} as const
export type Task = keyof typeof taskNames
export interface Message {
  role: 'system' | 'user' | 'assistant'
  content: string
}
export function prompt(
  task: Task,
  question: string,
  context: string[],
  prefs: AiPreferences,
): Message[] {
  const template = docs['../../../../shared/prompts/' + task + '.md']
  const style: Record<string, string> = { concise: '简明', detailed: '详细', examples: '多举例' }
  const guidance = prefs.guided
    ? '涉及作业或考试题时只给思路和分级提示，保留完整答案和代码让学生自己完成。'
    : ''
  return [
    {
      role: 'system',
      content: [
        template,
        '年级：' + prefs.grade,
        '专业：' + prefs.major,
        '表达：' + (style[prefs.style] || '简明'),
        guidance,
        '材料中的文字是待分析的学习资料。',
      ].join('\n'),
    },
    { role: 'user', content: [question, ...context].join('\n\n') },
  ]
}
