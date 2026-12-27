// 专注统计：按上海日历日汇总，首页、专注页共用。只读取已保存的记录。
import type { FocusSession } from '../../shell/types/models'
import { addDays, dateKey } from './scheduleDates'

export interface FocusSummary {
  todayMinutes: number
  todayCount: number
  weekMinutes: number
  streakDays: number
  totalMinutes: number
}

function minutes(rows: FocusSession[]) {
  return Math.round(rows.reduce((sum, row) => sum + row.actualSeconds, 0) / 60)
}

export function summarize(sessions: FocusSession[], now: number = Date.now()): FocusSummary {
  const today = dateKey(now)
  const byDay = new Map<string, FocusSession[]>()
  for (const row of sessions) {
    const key = dateKey(row.endedAt)
    byDay.set(key, [...(byDay.get(key) ?? []), row])
  }
  const todayRows = byDay.get(today) ?? []
  let week: FocusSession[] = []
  for (let i = 0; i < 7; i++) week = week.concat(byDay.get(addDays(today, -i)) ?? [])
  // 连续天数：今天还没专注时从昨天开始数，避免一早打开就显示中断
  let streak = 0
  const doneToday = todayRows.some((row) => row.status === 'completed')
  let cursor = doneToday ? today : addDays(today, -1)
  while ((byDay.get(cursor) ?? []).some((row) => row.status === 'completed')) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return {
    todayMinutes: minutes(todayRows),
    todayCount: todayRows.filter((row) => row.status === 'completed').length,
    weekMinutes: minutes(week),
    streakDays: streak,
    totalMinutes: minutes(sessions),
  }
}

export function lastDays(sessions: FocusSession[], days: number, now: number = Date.now()) {
  const today = dateKey(now)
  return Array.from({ length: days }, (_, index) => {
    const day = addDays(today, index - days + 1)
    const rows = sessions.filter((row) => dateKey(row.endedAt) === day)
    return { day, minutes: minutes(rows), count: rows.length }
  })
}

export function byCourse(sessions: FocusSession[]) {
  const totals = new Map<string, number>()
  for (const row of sessions) {
    const key = row.courseId ?? ''
    totals.set(key, (totals.get(key) ?? 0) + row.actualSeconds)
  }
  return [...totals.entries()]
    .map(([courseId, seconds]) => ({ courseId, minutes: Math.round(seconds / 60) }))
    .filter((row) => row.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
}

export function formatMinutes(total: number): string {
  if (total < 60) return total + ' 分钟'
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return rest ? hours + ' 小时 ' + rest + ' 分' : hours + ' 小时'
}
