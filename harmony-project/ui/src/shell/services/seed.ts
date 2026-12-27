// 与网页端一致的空白学期和计时设置。首次确认前，开学日期用本周一占位。
import { addDays, dateKey, weekday } from '../../timeline/core/scheduleDates'
import { defaultTimerSettings, idleTimer } from '../../timeline/core/timer'
import type { SemesterConfig, StudySeed } from '../types/models'

export const seed: StudySeed = {
  semester: {
    startDate: '',
    totalWeeks: 18,
    periods: [
      ['08:00', '08:45'],
      ['08:55', '09:40'],
      ['10:00', '10:45'],
      ['10:55', '11:40'],
      ['13:30', '14:15'],
      ['14:25', '15:10'],
      ['15:30', '16:15'],
      ['16:25', '17:10'],
      ['18:30', '19:15'],
      ['19:25', '20:10'],
    ].map(([start, end], i) => ({ index: i + 1, start, end })),
  },
  timerSettings: defaultTimerSettings,
  timerState: idleTimer(),
  courses: [],
  sessions: [],
  files: [],
  notes: [],
  snippets: [],
}

export function thisMonday(now: Date | number = Date.now()): string {
  const today = dateKey(now)
  return addDays(today, 1 - weekday(today))
}

export function defaultSemester(now: Date | number = Date.now()): SemesterConfig {
  const semester = structuredClone(seed.semester)
  if (!semester.startDate) semester.startDate = thisMonday(now)
  return semester
}
