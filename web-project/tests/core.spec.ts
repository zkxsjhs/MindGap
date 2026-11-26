// 作息模板、专注统计、相对时间、备份校验这些纯函数的边界。
import { describe, expect, it } from 'vitest'
import { generatePeriods, periodTemplates, validatePeriods } from '../src/core/periods'
import { summarize, formatMinutes, byCourse } from '../src/core/stats'
import { relativeTime } from '../src/core/time'
import { nextCourseColor, coursePalette } from '../src/core/colors'
import type { FocusSession } from '../src/types/models'

describe('作息时间', () => {
  it('按规则生成节次，三个模板都能通过校验', () => {
    const periods = generatePeriods({
      minutes: 45,
      gap: 10,
      blocks: [
        { start: '08:00', count: 2 },
        { start: '14:00', count: 1 },
      ],
    })
    expect(periods).toEqual([
      { index: 1, start: '08:00', end: '08:45' },
      { index: 2, start: '08:55', end: '09:40' },
      { index: 3, start: '14:00', end: '14:45' },
    ])
    for (const t of periodTemplates) expect(validatePeriods(generatePeriods(t.rule))).toBe('')
  })
  it('拒绝跨过午夜、下午早于上午和下课早于上课', () => {
    expect(() =>
      generatePeriods({ minutes: 45, gap: 10, blocks: [{ start: '23:30', count: 1 }] }),
    ).toThrow('24:00')
    expect(() =>
      generatePeriods({
        minutes: 45,
        gap: 10,
        blocks: [
          { start: '10:00', count: 2 },
          { start: '10:30', count: 1 },
        ],
      }),
    ).toThrow('依次推后')
    expect(validatePeriods([{ index: 1, start: '09:00', end: '08:00' }])).toContain('晚于上课时间')
  })
})

describe('专注统计', () => {
  const day = Date.parse('2026-11-25T12:00:00+08:00')
  const H = 3600e3
  const row = (
    endedAt: number,
    minutes: number,
    courseId?: string,
    status = 'completed',
  ): FocusSession => ({
    id: String(endedAt),
    title: '',
    courseId,
    plannedMinutes: 25,
    actualSeconds: minutes * 60,
    startedAt: endedAt - minutes * 60e3,
    endedAt,
    status,
  })
  it('今天、近 7 天和连续天数；今天还没专注时从昨天开始数', () => {
    const sessions = [
      row(day - 24 * H, 25, 'ds'),
      row(day - 48 * H, 50, 'ds'),
      row(day - 9 * 24 * H, 30, 'net'),
    ]
    const s = summarize(sessions, day)
    expect(s).toMatchObject({
      todayMinutes: 0,
      todayCount: 0,
      weekMinutes: 75,
      streakDays: 2,
      totalMinutes: 105,
    })
    expect(summarize([...sessions, row(day - H, 25, undefined, 'abandoned')], day).streakDays).toBe(
      2,
    )
    expect(byCourse(sessions)[0]).toEqual({ courseId: 'ds', minutes: 75 })
  })
  it('时长显示', () => {
    expect(formatMinutes(45)).toBe('45 分钟')
    expect(formatMinutes(120)).toBe('2 小时')
    expect(formatMinutes(135)).toBe('2 小时 15 分')
  })
})

it('相对时间：刚刚、分钟、今天、昨天、几天前、日期', () => {
  const now = new Date(2026, 10, 25, 15, 0).getTime()
  expect(relativeTime(now - 10e3, now)).toBe('刚刚')
  expect(relativeTime(now - 5 * 60e3, now)).toBe('5 分钟前')
  expect(relativeTime(new Date(2026, 10, 25, 9, 5).getTime(), now)).toBe('今天 09:05')
  expect(relativeTime(new Date(2026, 10, 24, 22, 30).getTime(), now)).toBe('昨天 22:30')
  expect(relativeTime(new Date(2026, 10, 21, 8, 0).getTime(), now)).toBe('4 天前')
  expect(relativeTime(new Date(2026, 9, 1).getTime(), now)).toBe('10月1日')
  expect(relativeTime(new Date(2025, 9, 1).getTime(), now)).toBe('2025年10月1日')
})

it('新课程优先使用还没用过的颜色', () => {
  expect(nextCourseColor([])).toBe(coursePalette[0])
  expect(nextCourseColor([coursePalette[0]])).toBe(coursePalette[1])
  expect(coursePalette).toContain(nextCourseColor(coursePalette))
})
