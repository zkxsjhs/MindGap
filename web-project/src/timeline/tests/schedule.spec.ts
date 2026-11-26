// 用统一的校历样本验证周次边界、单双周、下一节课和冲突判定。
import { describe, expect, it } from 'vitest'
import cases from '../../../../shared/test-cases.json'
import seed from '../../../../shared/test-calendar.json'
import {
  detectConflicts,
  getCoursesOn,
  getWeekIndex,
  nextCourse,
  parseTimetableText,
  parseWeeks,
} from '../core/schedule'

describe('校历', () => {
  it.each(cases.parseWeeks)('解析 $text', ({ text, expected }) => {
    expect(parseWeeks(text)).toEqual(expected)
  })
  it.each(cases.invalidWeeks)('拒绝无效周次 %s', (text) => {
    expect(() => parseWeeks(text)).toThrow()
  })
  it.each(cases.getWeekIndex)('计算 $date 的周次', ({ date, expected }) => {
    expect(getWeekIndex(date, seed.semester.startDate)).toBe(expected)
  })
  it.each(cases.getCoursesOn)('列出 $date 的课程', ({ date, ids }) => {
    expect(getCoursesOn(date, seed.semester, seed.courses).map((row) => row.course.id)).toEqual(ids)
  })
  it.each(cases.nextCourse)('查找 $now 之后的课', (row) => {
    const next = nextCourse(row.now, seed.semester, seed.courses)
    expect(next?.course.id ?? null).toBe(row.id)
    expect(next?.date ?? null).toBe(row.date)
  })
  it.each(cases.detectConflicts)('检测冲突 $leftWeeks / $rightWeeks', (row) => {
    const left = {
      ...seed.courses[0],
      sessions: [{ dayOfWeek: 1, startPeriod: 1, endPeriod: 2, weeks: row.leftWeeks }],
    }
    const right = {
      ...seed.courses[1],
      sessions: [
        {
          dayOfWeek: row.day,
          startPeriod: row.startPeriod,
          endPeriod: row.endPeriod,
          weeks: row.rightWeeks,
        },
      ],
    }
    const conflicts = detectConflicts([left, right])
    expect(conflicts.flatMap((conflict) => conflict.weeks)).toEqual(row.weeks)
  })
  it.each(cases.timetableText)('保留导入原行 $raw', (row) => {
    const [result] = parseTimetableText(row.raw)
    expect(result.raw).toBe(row.raw)
    expect(result.name).toBe(row.name)
    expect(result.dayOfWeek).toBe(row.dayOfWeek)
    expect(!result.error).toBe(row.valid)
  })
})
