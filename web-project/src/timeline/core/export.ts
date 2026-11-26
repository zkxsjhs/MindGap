// 将课程按周展开为日历事件，或按上课时段整理成带中文表头的表格。
import type { Course, CourseSession, SemesterConfig } from '../../shell/types/models'
import { dateOfSession } from './scheduleDates'

export interface IcsOptions {
  now?: Date
  alarmMinutes?: number
}

const crlf = '\r\n'
const zone = [
  'BEGIN:VTIMEZONE',
  'TZID:Asia/Shanghai',
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:+0800',
  'TZOFFSETTO:+0800',
  'TZNAME:CST',
  'END:STANDARD',
  'END:VTIMEZONE',
]

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

export function foldIcsLine(line: string): string {
  const parts: string[] = []
  const encoder = new TextEncoder()
  let part = ''
  let bytes = 0
  // 按码点迭代以保留中文和 emoji；续行开头的空格也占一个字节。
  for (const character of line) {
    const length = encoder.encode(character).length
    if (bytes + length > 75) {
      parts.push(part)
      part = ' '
      bytes = 1
    }
    part += character
    bytes += length
  }
  parts.push(part)
  return parts.join(crlf)
}

function times(session: CourseSession, semester: SemesterConfig): [string, string] {
  const start = semester.periods.find((p) => p.index === session.startPeriod)?.start
  const end = semester.periods.find((p) => p.index === session.endPeriod)?.end
  if (!start || !end) throw new Error('课程引用了学期中不存在的节次，请先校正课表')
  return [start, end]
}

function calendarEvents(course: Course, semester: SemesterConfig, opts: IcsOptions): string[] {
  const lines: string[] = []
  const stamp = (opts.now ?? new Date(course.updatedAt))
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
  course.sessions.forEach((session, index) => {
    const [start, end] = times(session, semester)
    for (const week of new Set(session.weeks)) {
      if (week < 1 || week > semester.totalWeeks) continue
      const date = dateOfSession(semester.startDate, week, session.dayOfWeek).replace(/-/g, '')
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + escapeIcs(course.id) + '-' + index + '-' + week + '@studydock',
        'DTSTAMP:' + stamp,
        'DTSTART;TZID=Asia/Shanghai:' + date + 'T' + start.replace(':', '') + '00',
        'DTEND;TZID=Asia/Shanghai:' + date + 'T' + end.replace(':', '') + '00',
        'SUMMARY:' + escapeIcs(course.name),
        'LOCATION:' + escapeIcs(course.location),
        'DESCRIPTION:' + escapeIcs('教师：' + course.teacher),
      )
      if (opts.alarmMinutes !== undefined) {
        const minutes = opts.alarmMinutes
        if (!Number.isSafeInteger(minutes) || minutes < 0) throw new Error('提醒分钟数应为非负整数')
        lines.push(
          'BEGIN:VALARM',
          'TRIGGER:-PT' + minutes + 'M',
          'ACTION:DISPLAY',
          'DESCRIPTION:' + escapeIcs(course.name + '即将开始'),
          'END:VALARM',
        )
      }
      lines.push('END:VEVENT')
    }
  })
  return lines
}

export function buildIcs(
  semester: SemesterConfig,
  courses: Course[],
  opts: IcsOptions = {},
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyDock//Course Schedule//ZH',
    'CALSCALE:GREGORIAN',
    ...zone,
    ...courses.flatMap((course) => calendarEvents(course, semester, opts)),
    'END:VCALENDAR',
  ]
  return lines.map(foldIcsLine).join(crlf) + crlf
}

function csvField(text: string): string {
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}

export function buildCsv(courses: Course[], semester: SemesterConfig): string {
  const rows = [['课程', '星期', '节次', '时间', '周次', '地点', '教师']]
  for (const course of courses) {
    for (const session of course.sessions) {
      const [start, end] = times(session, semester)
      rows.push([
        course.name,
        '周' + '一二三四五六日'.charAt(session.dayOfWeek - 1),
        session.startPeriod + '-' + session.endPeriod,
        start + '-' + end,
        session.weeks.join(','),
        course.location,
        course.teacher,
      ])
    }
  }
  return '\uFEFF' + rows.map((row) => row.map(csvField).join(',')).join(crlf) + crlf
}
