// 跳过解释文字，识别成对括号。括号出现在 JSON 字符串中时不计数。
export function extractJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    /* 模型有时会加代码围栏，继续寻找第一个完整结构。 */
  }
  const start = text.search(/[\[{]/)
  if (start >= 0) {
    let depth = 0,
      quoted = false,
      escaped = false
    for (let i = start; i < text.length; i++) {
      const ch = text[i]
      if (quoted) {
        if (escaped) escaped = false
        else if (ch === '\\') escaped = true
        else if (ch === '"') quoted = false
        continue
      }
      if (ch === '"') {
        quoted = true
        continue
      }
      if (ch === '{' || ch === '[') depth++
      if (ch === '}' || ch === ']') depth--
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1))
        } catch {
          break
        }
      }
    }
  }
  throw new Error('AI 返回格式错误，请重试或调整模型。')
}
export function textField(value: unknown, field: string): string {
  if (typeof value !== 'object' || value === null) throw new Error('AI 返回格式错误：需要对象。')
  const result = (value as Record<string, unknown>)[field]
  if (typeof result !== 'string' || !result.trim())
    throw new Error('AI 返回缺少有效字段 ' + field + '。')
  return result
}
