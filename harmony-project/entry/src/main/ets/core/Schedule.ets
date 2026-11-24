// 按校历展开课程，首页、课表、导出和服务卡片共用相同的日期规则。
import { Course, CourseSession, SemesterConfig } from '../model/Models'
import { addDays, dateKey, dayNumber, weekday, instantOf, DateInput } from './Dates'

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
  const parts = text.trim().replace(new RegExp('\\s', 'g'), '').replace(new RegExp('，', 'g'), ',').split(',')
  for (const part of parts) {
    const match = new RegExp('^(\\d+)(?:-(\\d+))?周?([单双]?)周?$').exec(part)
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
  return Array.from(result).sort((a, b) => a - b)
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
      : instantOf(now)
  for (let day = firstDay; day < end; day = addDays(day, 1)) {
    const match = getCoursesOn(day, semester, courses).find(
      (row) => Date.parse(row.date + 'T' + row.startTime + ':00+08:00') >= instant,
    )
    if (match) return match
  }
  return null
}

interface SessionEntry { course: Course; session: CourseSession; index: number }

export function detectConflicts(courses: Course[]): CourseConflict[] {
  const entries: SessionEntry[] = []
  for (const course of courses) {
    course.sessions.forEach((session, index) => {
      const entry: SessionEntry = { course: course, session: session, index: index }
      entries.push(entry)
    })
  }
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
  const row: TimetableRow = {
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
    new RegExp('^(.+?)\\s+(?:星期|周)([一二三四五六日天1-7])\\s+(\\d+)(?:[-~至](\\d+))?节\\s+([^\\s]+)(?:\\s+(\\S+))?(?:\\s+(.+))?$')
  const match = pattern.exec(raw.trim())
  if (!match) {
    row.error = '未识别本行，请对照原文补全课程、星期、节次和周次'
    return row
  }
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
    row.error = (error as Error).message || '请检查周次'
  }
  return row
}

export function parseTimetableText(text: string): TimetableRow[] {
  return text
    .split(new RegExp('\\r?\\n'))
    .filter((line) => line.trim().length > 0)
    .map<TimetableRow>((line: string) => parseRow(line))
}
