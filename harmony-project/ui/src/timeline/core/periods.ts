// 作息时间：常见模板和按规则批量生成节次。生成结果仍可逐节手动修改。
import type { PeriodTime } from '../../shell/types/models'

export interface PeriodBlock {
  start: string
  count: number
}

export interface PeriodRule {
  minutes: number
  gap: number
  blocks: PeriodBlock[]
}

export function toMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return NaN
  return Number(match[1]) * 60 + Number(match[2])
}

export function toTime(minutes: number): string {
  const value = ((Math.round(minutes) % 1440) + 1440) % 1440
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
}

export function generatePeriods(rule: PeriodRule): PeriodTime[] {
  if (!(rule.minutes >= 10 && rule.minutes <= 240))
    throw new Error('每节课时长应在 10 到 240 分钟之间')
  if (!(rule.gap >= 0 && rule.gap <= 120)) throw new Error('课间休息应在 0 到 120 分钟之间')
  const periods: PeriodTime[] = []
  let last = -1
  for (const block of rule.blocks) {
    if (!block.count) continue
    let cursor = toMinutes(block.start)
    if (!Number.isFinite(cursor)) throw new Error('请填写有效的开始时间')
    if (cursor < last) throw new Error('上午、下午、晚上的开始时间需要依次推后，且不能与上一段重叠')
    for (let i = 0; i < block.count; i++) {
      const end = cursor + rule.minutes
      if (end >= 1440) throw new Error('节次超过了当天 24:00，请减少节数或提前开始时间')
      periods.push({ index: periods.length + 1, start: toTime(cursor), end: toTime(end) })
      last = end
      cursor = end + rule.gap
    }
  }
  if (!periods.length) throw new Error('至少需要 1 节课')
  return periods
}

export interface PeriodTemplate {
  id: string
  name: string
  rule: PeriodRule
}

export const periodTemplates: PeriodTemplate[] = [
  {
    id: 'common-45',
    name: '45 分钟一节，上午 4 节、下午 4 节、晚上 3 节',
    rule: {
      minutes: 45,
      gap: 10,
      blocks: [
        { start: '08:00', count: 4 },
        { start: '14:00', count: 4 },
        { start: '19:00', count: 3 },
      ],
    },
  },
  {
    id: 'morning-5',
    name: '45 分钟一节，上午 5 节、下午 4 节、晚上 3 节',
    rule: {
      minutes: 45,
      gap: 5,
      blocks: [
        { start: '08:00', count: 5 },
        { start: '13:30', count: 4 },
        { start: '18:30', count: 3 },
      ],
    },
  },
  {
    id: 'block-90',
    name: '大节制，90 分钟一节，每天 5 大节',
    rule: {
      minutes: 90,
      gap: 15,
      blocks: [
        { start: '08:00', count: 2 },
        { start: '14:00', count: 2 },
        { start: '19:00', count: 1 },
      ],
    },
  },
]

export function validatePeriods(periods: PeriodTime[]): string {
  if (!periods.length) return '至少需要 1 节课'
  if (periods.length > 20) return '每天最多 20 节'
  for (const [index, period] of periods.entries()) {
    const start = toMinutes(period.start)
    const end = toMinutes(period.end)
    if (!Number.isFinite(start) || !Number.isFinite(end))
      return '第 ' + (index + 1) + ' 节时间不完整'
    if (start >= end) return '第 ' + (index + 1) + ' 节的下课时间要晚于上课时间'
    if (index > 0 && start < toMinutes(periods[index - 1].end))
      return '第 ' + (index + 1) + ' 节与上一节时间重叠'
  }
  return ''
}
