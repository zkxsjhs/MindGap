// 列表里的“刚刚 / 5 分钟前 / 昨天 14:20 / 3月2日”。纯函数，传入 now 便于测试。
function pad(n: number) {
  return String(n).padStart(2, '0')
}

function dayStart(ms: number) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function relativeTime(ms: number, now = Date.now()): string {
  const diff = now - ms
  if (diff < 45_000) return '刚刚'
  if (diff < 3_600_000) return Math.max(1, Math.round(diff / 60_000)) + ' 分钟前'
  const date = new Date(ms)
  const clock = pad(date.getHours()) + ':' + pad(date.getMinutes())
  const days = Math.round((dayStart(now) - dayStart(ms)) / 86_400_000)
  if (days <= 0) return '今天 ' + clock
  if (days === 1) return '昨天 ' + clock
  if (days < 7) return days + ' 天前'
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  return (
    (sameYear ? '' : date.getFullYear() + '年') +
    (date.getMonth() + 1) +
    '月' +
    date.getDate() +
    '日'
  )
}
