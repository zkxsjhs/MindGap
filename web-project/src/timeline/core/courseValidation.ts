// 输入中的周次先作为文本，保存前才转换为升序数组，方便提示具体错误。
import { parseWeeks } from './schedule'
import type { Course, CourseSession, SemesterConfig } from '../../shell/types/models'

export interface SessionDraft {
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
  weeksText: string
}
export function toSession(draft: SessionDraft, semester: SemesterConfig): CourseSession {
  if (!Number.isInteger(draft.dayOfWeek) || draft.dayOfWeek < 1 || draft.dayOfWeek > 7)
    throw new Error('星期须为 1 到 7')
  if (!semester.periods.some((item) => item.index === draft.startPeriod))
    throw new Error('请选择有效的开始节')
  if (!semester.periods.some((item) => item.index === draft.endPeriod))
    throw new Error('请选择有效的结束节')
  if (draft.endPeriod < draft.startPeriod) throw new Error('结束节不能早于开始节')
  const weeks = parseWeeks(draft.weeksText)
  if (!weeks.length || weeks.some((week) => week < 1 || week > semester.totalWeeks))
    throw new Error('周次须在第 1 至 ' + semester.totalWeeks + ' 周之间')
  return {
    dayOfWeek: draft.dayOfWeek,
    startPeriod: draft.startPeriod,
    endPeriod: draft.endPeriod,
    weeks,
  }
}

export function makeCourse(
  name: string,
  location: string,
  teacher: string,
  color: string,
  sessions: CourseSession[],
  identity: Pick<Course, 'id' | 'createdAt' | 'updatedAt'>,
): Course {
  if (!name.trim()) throw new Error('请填写课程名称')
  if (!sessions.length) throw new Error('请至少添加一个上课时段')
  return {
    ...identity,
    name: name.trim(),
    location: location.trim(),
    teacher: teacher.trim(),
    color,
    sessions,
  }
}
export const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
