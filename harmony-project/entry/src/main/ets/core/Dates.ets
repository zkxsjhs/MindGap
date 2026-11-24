// 校历以北京时间解释，日期加减使用 UTC 日序号，避免夏令时偏差。
export type DateInput = string | number | Date
const DAY_MS: number = 86400000

export function instantOf(input: DateInput): number {
  if (typeof input === 'number') return input
  if (typeof input === 'string') return Date.parse(input)
  return input.getTime()
}

export function dateKey(input: DateInput): string {
  if (typeof input === 'string' && new RegExp('^\\d{4}-\\d{2}-\\d{2}$').test(input)) return input
  const time = instantOf(input)
  if (!Number.isFinite(time)) throw new Error('日期格式应为年-月-日')
  return new Date(time + 8 * 3600000).toISOString().slice(0, 10)
}

export function dayNumber(date: string): number {
  const time = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error('校历中出现无效日期')
  }
  return time / DAY_MS
}

export function addDays(date: string, days: number): string {
  return new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10)
}

export function weekday(date: string): number {
  return new Date(dayNumber(date) * DAY_MS).getUTCDay() || 7
}

export function dateOfSession(start: string, week: number, day: number): string {
  return addDays(start, (week - 1) * 7 + (day - weekday(start) + 7) % 7)
}
