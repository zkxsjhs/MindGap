// 把时段逐周展开为日历事件，中文和表情在 UTF-8 边界上折行。
import { Course, SemesterConfig } from '../model/Models'
import { dateOfSession } from './Dates'
import { sessionTimes } from './Csv'

export interface IcsOptions { now?: Date; alarmMinutes?: number }

function escapeIcs(text: string): string {
  return text.split('\\').join('\\\\').replace(new RegExp('\\r\\n|\\r|\\n', 'g'), '\\n')
    .split(',').join('\\,').split(';').join('\\;')
}

export function foldIcsLine(line: string): string {
  const parts: string[] = []
  let part = ''
  let bytes = 0
  for (let i = 0; i < line.length; i++) {
    const cp = line.codePointAt(i) ?? 0
    const length = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4
    if (bytes + length > 75) {
      parts.push(part)
      part = ' '
      bytes = 1
    }
    part += cp > 65535 ? line.slice(i, i + 2) : line.charAt(i)
    if (cp > 65535) i++
    bytes += length
  }
  parts.push(part)
  return parts.join('\r\n')
}

function appendAlarm(lines: string[], course: Course, minutes: number): void {
  if (!Number.isSafeInteger(minutes) || minutes < 0) throw new Error('提醒分钟数应为非负整数')
  lines.push('BEGIN:VALARM', 'TRIGGER:-PT' + minutes + 'M', 'ACTION:DISPLAY',
    'DESCRIPTION:' + escapeIcs(course.name + '即将开始'), 'END:VALARM')
}

function appendEvents(lines: string[], course: Course, semester: SemesterConfig, opts: IcsOptions): void {
  const stamp = (opts.now ?? new Date(course.updatedAt)).toISOString()
    .replace(new RegExp('[-:]', 'g'), '').replace(new RegExp('\\.\\d{3}'), '')
  course.sessions.forEach((session, index) => {
    const times = sessionTimes(session, semester)
    for (const week of Array.from(new Set<number>(session.weeks))) {
      if (week < 1 || week > semester.totalWeeks) continue
      const date = dateOfSession(semester.startDate, week, session.dayOfWeek).split('-').join('')
      lines.push('BEGIN:VEVENT', 'UID:' + escapeIcs(course.id) + '-' + index + '-' + week + '@studydock',
        'DTSTAMP:' + stamp, 'DTSTART;TZID=Asia/Shanghai:' + date + 'T' + times.start.replace(':','') + '00',
        'DTEND;TZID=Asia/Shanghai:' + date + 'T' + times.end.replace(':','') + '00',
        'SUMMARY:' + escapeIcs(course.name), 'LOCATION:' + escapeIcs(course.location),
        'DESCRIPTION:' + escapeIcs('教师：' + course.teacher))
      if (opts.alarmMinutes !== undefined) appendAlarm(lines, course, opts.alarmMinutes)
      lines.push('END:VEVENT')
    }
  })
}

export function buildIcs(semester: SemesterConfig, courses: Course[], opts: IcsOptions = {}): string {
  const lines: string[] = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//StudyDock//Course Schedule//ZH',
    'CALSCALE:GREGORIAN','BEGIN:VTIMEZONE','TZID:Asia/Shanghai','BEGIN:STANDARD',
    'DTSTART:19700101T000000','TZOFFSETFROM:+0800','TZOFFSETTO:+0800','TZNAME:CST',
    'END:STANDARD','END:VTIMEZONE']
  for (const course of courses) appendEvents(lines, course, semester, opts)
  lines.push('END:VCALENDAR')
  return lines.map<string>(foldIcsLine).join('\r\n') + '\r\n'
}
