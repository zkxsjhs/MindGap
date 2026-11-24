// 校历按上海民用日期计算；用 UTC 日序号做加减，避开宿主时区的夏令时。
export type DateInput = string | number | Date
export const DAY_MS = 86_400_000
const SHANGHAI_OFFSET = 8 * 3_600_000

export function dateKey(input: DateInput): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input
  }
  const time = new Date(input).getTime()
  if (!Number.isFinite(time)) throw new Error('日期格式应为年-月-日')
  return new Date(time + SHANGHAI_OFFSET).toISOString().slice(0, 10)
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
  const offset = (day - weekday(start) + 7) % 7
  return addDays(start, (week - 1) * 7 + offset)
}
