// 原生页面与卡片共用的校验和汇总，课表及计时仍调用双端核心。
import { StudySeed, SemesterConfig, Course, Note, Snippet, TimerState, PeriodTime, CourseSession } from '../model/Models'
import { dateKey, dayNumber } from './Dates'
import { nextCourse, detectConflicts, parseWeeks } from './Schedule'
import { timerReducer } from './Timer'
import { queryList, QueryOptions } from './Query'

export interface FocusCardData {
  title: string
  timerText: string
  remainingMs: number
  endAt: number
  running: boolean
  nextName: string
  nextTime: string
  nextLocation: string
  todayMinutes: number
  empty: boolean
  updatedAt: number
}

export function remainingTime(state: TimerState, now: number): number {
  return countdownMs(state.endAt, state.remainingMs, now)
}

export function countdownMs(endAt: number, remainingMs: number, now: number): number {
  return Math.max(0, endAt > 0 ? endAt - now : remainingMs)
}

export function clockText(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000)
  return Math.floor(seconds / 60).toString().padStart(2, '0') + ':' +
    (seconds % 60).toString().padStart(2, '0')
}

export function focusMinutes(seed: StudySeed, now: number): number {
  return Math.floor(seed.sessions.filter(row => dateKey(row.endedAt) === dateKey(now))
    .reduce((sum, row) => sum + row.actualSeconds, 0) / 60)
}

export function cardData(seed: StudySeed, now: number): FocusCardData {
  const state = timerReducer(seed.timerState, { type: 'tick' }, now, seed.timerSettings).state
  const expired = seed.timerState.endAt > 0 && now >= seed.timerState.endAt
  const running = !expired && state.endAt > now && state.phase !== 'paused'
  const next = seed.semester.startDate ? nextCourse(now, seed.semester, seed.courses) : null
  const remaining = remainingTime(state, now)
  return {
    title: state.phase === 'idle' ? '准备好开始了吗' : (state.title || '学习专注') +
      (state.phase === 'paused' ? ' · 已暂停' : state.phase === 'focusing' ? '' : ' · 休息'),
    timerText: state.phase === 'idle' ? '开始专注' : clockText(remaining),
    remainingMs: remaining,
    endAt: running ? state.endAt : 0,
    running: running,
    nextName: next?.course.name ?? '暂无下一节课',
    nextTime: next ? next.date + ' ' + next.startTime + '–' + next.endTime : '',
    nextLocation: next?.course.location ?? '',
    todayMinutes: focusMinutes(seed, now),
    empty: state.phase === 'idle' && next === null,
    updatedAt: now
  }
}

export function validateSemester(semester: SemesterConfig): void {
  dayNumber(semester.startDate)
  if (!Number.isInteger(semester.totalWeeks) || semester.totalWeeks < 1 || semester.totalWeeks > 53) {
    throw new Error('学期周数应为 1–53')
  }
  if (!semester.periods.length) throw new Error('请设置节次时间')
  validatePeriods(semester.periods)
}

export function validatePeriods(periods: PeriodTime[]): void {
  const ids: number[] = []
  let last = ''
  periods.forEach(period => {
    if (!period || !Number.isInteger(period.index) || period.index < 1 ||
      (ids.length > 0 && period.index <= ids[ids.length - 1]) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(period.start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(period.end) ||
      period.start >= period.end || (last.length > 0 && period.start < last)) {
      throw new Error('节次编号不能重复，时间须递增且不能重叠')
    }
    ids.push(period.index)
    last = period.end
  })
}

export function validateCourse(course: Course, semester: SemesterConfig, courses: Course[],
  checkConflicts: boolean = true): void {
  validateSemester(semester)
  if (!course.name.trim() || !course.sessions.length) throw new Error('请填写课名和至少一个上课时段')
  course.sessions.forEach(session => {
    if (!Number.isInteger(session.dayOfWeek) || session.dayOfWeek < 1 || session.dayOfWeek > 7 ||
      session.startPeriod > session.endPeriod ||
      !semester.periods.some(p => p.index === session.startPeriod) ||
      !semester.periods.some(p => p.index === session.endPeriod) ||
      session.weeks.length === 0 || session.weeks.some(w => !Number.isInteger(w) || w < 1 || w > semester.totalWeeks)) {
      throw new Error('星期、节次或周次超出当前学期范围')
    }
  })
  if (checkConflicts && detectConflicts(courses.filter(row => row.id !== course.id).concat(course)).length) {
    throw new Error('存在课程时间冲突，请调整周次或时段')
  }
}

export function sessionWeeks(text: string, total: number): number[] {
  const weeks = parseWeeks(text)
  if (weeks.some(week => week > total)) throw new Error('周次超出学期范围')
  return weeks
}

export function findNotes(notes: Note[], keyword: string): Note[] {
  const options: QueryOptions<Note> = {
    keyword: keyword, fields: (note: Note): string[] => [note.title, note.content, note.tags.join(' ')],
    pageSize: Math.max(1, notes.length)
  }
  return queryList(notes, options).list
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt)
}

export function findSnippets(snippets: Snippet[], keyword: string): Snippet[] {
  const options: QueryOptions<Snippet> = {
    keyword: keyword, fields: (row: Snippet): string[] => [row.title, row.code, row.language, row.tags.join(' ')],
    pageSize: Math.max(1, snippets.length)
  }
  return queryList(snippets, options).list
    .sort((a, b) => Number(b.starred) - Number(a.starred) || b.updatedAt - a.updatedAt)
}

interface AiAddress { base: string; local: boolean }

function aiAddress(value: string): AiAddress {
  const base = value.trim().replace(/\/chat\/completions\/?$/i, '').replace(/\/+$/, '')
  const match = /^(https?):\/\/(\[[0-9a-f:.]+\]|[^:/\s?#@]+)(?::(\d+))?(\/[^\s?#]*)?$/i.exec(base)
  if (!match || (match[3] && Number(match[3]) > 65535)) {
    throw new Error('请输入完整的 HTTPS 服务地址，本机调试可使用 localhost')
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(match[2].toLowerCase())
  if (match[1].toLowerCase() !== 'https' && !local) throw new Error('远程服务请使用 HTTPS 地址')
  return { base: base, local: local }
}

export function aiEndpoint(base: string, path: string): string {
  return aiAddress(base).base + path
}

export function requiresAiKey(base: string): boolean {
  return !aiAddress(base).local
}

export function parsePeriodsText(text: string): PeriodTime[] {
  return text.trim().split('\n').map((line: string): PeriodTime => {
    const fields = line.split(/[,，]/).map(field => field.trim())
    if (fields.length !== 3) throw new Error('每行节次格式为 编号,开始时间,结束时间')
    return { index: Number(fields[0]), start: fields[1], end: fields[2] }
  })
}

export function parseSessionsText(text: string, totalWeeks: number): CourseSession[] {
  return text.trim().split('\n').map((line: string): CourseSession => {
    const fields = line.split(/[;；]/).map(field => field.trim())
    if (fields.length !== 4) throw new Error('每行填写 星期;起始节;结束节;周次')
    return { dayOfWeek: Number(fields[0]), startPeriod: Number(fields[1]), endPeriod: Number(fields[2]),
      weeks: sessionWeeks(fields[3], totalWeeks) }
  })
}
