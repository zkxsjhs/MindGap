// 按校历展开课程，首页、课表、导出和服务卡片共用相同的日期规则。
import type { Course, CourseSession, SemesterConfig } from '../../shell/types/models'
import { addDays, dateKey, dayNumber, weekday, type DateInput } from './scheduleDates'

export interface ScheduledCourse {
  course: Course
  session: CourseSession
  sessionIdx: number
  date: string
  startTime: string
  endTime: string
}

export interface CourseConflict {
  left: Course
  right: Course
  leftSessionIdx: number
  rightSessionIdx: number
  weeks: number[]
}

export interface TimetableRow {
  raw: string
  name: string
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
  weeksText: string
  location: string
  teacher: string
  error: string
}

export function getWeekIndex(date: DateInput, semesterStart: string): number {
  return Math.floor((dayNumber(dateKey(date)) - dayNumber(semesterStart)) / 7) + 1
}

export function parseWeeks(text: string): number[] {
  const result = new Set<number>()
  const parts = text.trim().replace(/\s/g, '').replace(/，/g, ',').split(',')
  for (const part of parts) {
    const match = /^(\d+)(?:-(\d+))?周?([单双]?)周?$/.exec(part)
    if (!match) throw new Error('周次示例：1-16、1-15单、3,5,7')
    const start = Number(match[1])
    const end = Number(match[2] || match[1])
    if (start < 1 || end < start || end > 53) throw new Error('周次范围应递增，且在 1 至 53 之间')
    for (let week = start; week <= end; week++) {
      if (match[3] === '单' && week % 2 === 0) continue
      if (match[3] === '双' && week % 2 === 1) continue
      result.add(week)
    }
  }
  if (!result.size) throw new Error('所选范围没有符合单双周条件的周次')
  return [...result].sort((a, b) => a - b)
}

export function getCoursesOn(
  input: DateInput,
  semester: SemesterConfig,
  courses: Course[],
): ScheduledCourse[] {
  const date = dateKey(input)
  const day = weekday(date)
  const week = getWeekIndex(date, semester.startDate)
  if (week < 1 || week > semester.totalWeeks) return []
  const rows: ScheduledCourse[] = []
  for (const course of courses) {
    course.sessions.forEach((session, sessionIdx) => {
      if (session.dayOfWeek !== day || !session.weeks.includes(week)) return
      const startTime = semester.periods.find((p) => p.index === session.startPeriod)?.start
      const endTime = semester.periods.find((p) => p.index === session.endPeriod)?.end
      if (startTime && endTime) rows.push({ course, session, sessionIdx, date, startTime, endTime })
    })
  }
  return rows.sort((a, b) => a.startTime.localeCompare(b.startTime))
}

export function nextCourse(
  now: DateInput,
  semester: SemesterConfig,
  courses: Course[],
): ScheduledCourse | null {
  const today = dateKey(now)
  const firstDay = today < semester.startDate ? semester.startDate : today
  const end = addDays(semester.startDate, semester.totalWeeks * 7)
  const instant =
    typeof now === 'string' && now.length === 10
      ? Date.parse(now + 'T00:00:00+08:00')
      : new Date(now).getTime()
  for (let day = firstDay; day < end; day = addDays(day, 1)) {
    const match = getCoursesOn(day, semester, courses).find(
      (row) => Date.parse(row.date + 'T' + row.startTime + ':00+08:00') >= instant,
    )
    if (match) return match
  }
  return null
}

export function detectConflicts(courses: Course[]): CourseConflict[] {
  const entries = courses.flatMap((course) =>
    course.sessions.map((session, index) => ({ course, session, index })),
  )
  const conflicts: CourseConflict[] = []
  entries.forEach((a, index) => {
    for (const b of entries.slice(index + 1)) {
      if (a.session.dayOfWeek !== b.session.dayOfWeek) continue
      if (
        a.session.endPeriod < b.session.startPeriod ||
        b.session.endPeriod < a.session.startPeriod
      )
        continue
      const weeks = a.session.weeks.filter((week) => b.session.weeks.includes(week))
      if (weeks.length)
        conflicts.push({
          left: a.course,
          right: b.course,
          leftSessionIdx: a.index,
          rightSessionIdx: b.index,
          weeks,
        })
    }
  })
  return conflicts
}

function parseRow(raw: string): TimetableRow {
  const row = {
    raw,
    name: '',
    dayOfWeek: 0,
    startPeriod: 0,
    endPeriod: 0,
    weeksText: '',
    location: '',
    teacher: '',
    error: '',
  }
  const pattern =
    /^(.+?)\s+(?:星期|周)([一二三四五六日天1-7])\s+(\d+)(?:[-~至](\d+))?节\s+([^\s]+)(?:\s+(\S+))?(?:\s+(.+))?$/
  const match = pattern.exec(raw.trim())
  if (!match) return { ...row, error: '未识别本行，请对照原文补全课程、星期、节次和周次' }
  row.name = match[1]
  row.dayOfWeek = Number(match[2]) || '一二三四五六日'.indexOf(match[2].replace('天', '日')) + 1
  row.startPeriod = Number(match[3])
  row.endPeriod = Number(match[4] || match[3])
  row.weeksText = match[5]
  row.location = match[6] || ''
  row.teacher = match[7] || ''
  try {
    parseWeeks(row.weeksText)
    if (row.startPeriod < 1) row.error = '起始节次至少为 1'
    if (row.endPeriod < row.startPeriod) row.error = '结束节不能早于开始节'
  } catch (error) {
    row.error = error instanceof Error ? error.message : '请检查周次'
  }
  return row
}

export function parseTimetableText(text: string): TimetableRow[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map(parseRow)
}

// 当前时刻（上海时间）距当天 0 点的分钟数。
export function minutesOfDay(now: DateInput): number {
  const time = new Date(now).getTime() + 8 * 3_600_000
  return Math.floor((((time % 86_400_000) + 86_400_000) % 86_400_000) / 60_000)
}

function clock(time: string) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export interface TodayStatus {
  rows: ScheduledCourse[]
  current?: ScheduledCourse
  // 当前课程已进行的比例，0 到 1
  progress: number
  // 距下课或下一节课开始的分钟数
  minutesLeft: number
  upcoming?: ScheduledCourse
}

export function todayStatus(
  now: DateInput,
  semester: SemesterConfig,
  courses: Course[],
): TodayStatus {
  const rows = getCoursesOn(now, semester, courses)
  const minute = minutesOfDay(now)
  const current = rows.find((row) => clock(row.startTime) <= minute && minute < clock(row.endTime))
  const upcoming = rows.find((row) => clock(row.startTime) > minute)
  if (current) {
    const start = clock(current.startTime)
    const end = clock(current.endTime)
    return {
      rows,
      current,
      upcoming,
      progress: (minute - start) / Math.max(1, end - start),
      minutesLeft: end - minute,
    }
  }
  return {
    rows,
    upcoming,
    progress: 0,
    minutesLeft: upcoming ? clock(upcoming.startTime) - minute : 0,
  }
}

export type SemesterPhase = 'before' | 'during' | 'after'

export function semesterPhase(now: DateInput, semester: SemesterConfig): SemesterPhase {
  const week = getWeekIndex(now, semester.startDate)
  if (week < 1) return 'before'
  if (week > semester.totalWeeks) return 'after'
  return 'during'
}

// 周次数组压缩成易读文字，例如 [1,3,5,7] → 1-7 单周。
export function describeWeeks(weeks: number[]): string {
  if (!weeks.length) return ''
  const sorted = [...weeks].sort((a, b) => a - b)
  const step = sorted.length > 1 ? sorted[1] - sorted[0] : 1
  const even = sorted.every((week, i) => i === 0 || week - sorted[i - 1] === step)
  if (even && step === 2 && sorted.length > 2)
    return sorted[0] + '-' + sorted.at(-1) + (sorted[0] % 2 ? ' 单周' : ' 双周')
  const parts: string[] = []
  let start = sorted[0]
  let prev = sorted[0]
  for (const week of sorted.slice(1).concat(Number.NaN)) {
    if (week === prev + 1) {
      prev = week
      continue
    }
    parts.push(start === prev ? String(start) : start + '-' + prev)
    start = prev = week
  }
  return parts.join(', ') + ' 周'
}
