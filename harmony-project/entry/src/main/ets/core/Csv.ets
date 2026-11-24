// 提取节次时间，用 BOM 和双引号确保中文表格能在电子表格软件中读取。
import { Course, CourseSession, SemesterConfig } from '../model/Models'

export interface SessionTimes { start: string; end: string }

export function sessionTimes(session: CourseSession, semester: SemesterConfig): SessionTimes {
  const start = semester.periods.find(p => p.index === session.startPeriod)
  const end = semester.periods.find(p => p.index === session.endPeriod)
  if (!start || !end) throw new Error('课程引用了学期中不存在的节次，请先校正课表')
  return { start: start.start, end: end.end }
}

function csvField(text: string): string {
  if (!new RegExp('[",\\r\\n]').test(text)) return text
  return '"' + text.split('"').join('""') + '"'
}

export function buildCsv(courses: Course[], semester: SemesterConfig): string {
  const rows: string[][] = [['课程', '星期', '节次', '时间', '周次', '地点', '教师']]
  for (const course of courses) {
    for (const session of course.sessions) {
      const times = sessionTimes(session, semester)
      rows.push([course.name, '周' + '一二三四五六日'.charAt(session.dayOfWeek - 1),
        session.startPeriod + '-' + session.endPeriod, times.start + '-' + times.end,
        session.weeks.join(','), course.location, course.teacher])
    }
  }
  const lines = rows.map<string>((row: string[]) => row.map<string>(csvField).join(','))
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}
