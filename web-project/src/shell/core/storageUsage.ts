// 估算本机文本快照用量，区分当前用户数据和同源页面共用的空间。
const estimatedQuota = 5 * 1024 * 1024

export function summarizeStorage(
  entries: readonly { key: string; value: string; category?: string }[],
) {
  const categories = new Map<string, number>()
  let currentBytes = 0
  let originBytes = 0
  for (const { key, value, category } of entries) {
    // 存储的字符串按 UTF-16 代码单元估算，实际配额和记账方式由浏览器决定。
    const bytes = (key.length + value.length) * 2
    originBytes += bytes
    if (category === undefined) continue
    currentBytes += bytes
    categories.set(category, (categories.get(category) ?? 0) + bytes)
  }
  return { categories, currentBytes, originBytes, nearLimit: originBytes >= estimatedQuota * 0.8 }
}
