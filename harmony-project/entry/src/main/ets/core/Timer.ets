// 以时间戳推进番茄状态，每次只返回新值与可选学习记录。
import { TimerState, TimerSettings, FocusSession } from '../model/Models'

export interface TimerEvent {
  type: string
  title?: string
  courseId?: string
  fileId?: string
}
export interface TimerResult { state: TimerState; record: FocusSession | null }

export const defaultTimerSettings: TimerSettings = {
  focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15,
  longBreakEvery: 4, autoStartNext: false, soundOn: false
}

export function idleTimer(completedInCycle: number = 0): TimerState {
  return { phase: 'idle', pausedPhase: '', endAt: 0, remainingMs: 0,
    completedInCycle: completedInCycle, startedAt: 0, title: '' }
}

function copyTimer(s: TimerState): TimerState {
  return { phase: s.phase, pausedPhase: s.pausedPhase, endAt: s.endAt, remainingMs: s.remainingMs,
    completedInCycle: s.completedInCycle, title: s.title, courseId: s.courseId, fileId: s.fileId,
    startedAt: s.startedAt, plannedMinutes: s.plannedMinutes }
}

function beginFocus(s: TimerState, e: TimerEvent, now: number, settings: TimerSettings): TimerState {
  const next = idleTimer(s.completedInCycle)
  next.phase = 'focusing'
  next.startedAt = now
  next.remainingMs = settings.focusMinutes * 60000
  next.endAt = now + next.remainingMs
  next.plannedMinutes = settings.focusMinutes
  next.title = e.title?.trim() || '学习专注'
  next.courseId = e.courseId
  next.fileId = e.fileId
  return next
}

function beginRest(s: TimerState, now: number, cfg: TimerSettings): TimerState {
  const next = copyTimer(s)
  next.completedInCycle += 1
  const long = next.completedInCycle >= cfg.longBreakEvery
  if (long) next.completedInCycle = 0
  next.phase = long ? 'longBreak' : 'shortBreak'
  next.pausedPhase = ''
  next.remainingMs = (long ? cfg.longBreakMinutes : cfg.shortBreakMinutes) * 60000
  next.startedAt = cfg.autoStartNext ? now : 0
  next.endAt = cfg.autoStartNext ? now + next.remainingMs : 0
  return next
}

function record(s: TimerState, end: number, complete: boolean, cfg: TimerSettings): FocusSession | null {
  const phase = s.phase === 'paused' ? s.pausedPhase : s.phase
  if (phase !== 'focusing') return null
  const planned = s.plannedMinutes ?? cfg.focusMinutes
  const left = s.phase === 'paused' ? s.remainingMs : Math.max(0, s.endAt - end)
  const seconds = Math.floor(Math.max(0, planned * 60000 - left) / 1000)
  if (!complete && seconds < 60) return null
  return { id: 'focus-' + s.startedAt, title: s.title, courseId: s.courseId, fileId: s.fileId,
    plannedMinutes: planned, actualSeconds: seconds, startedAt: s.startedAt, endedAt: end,
    status: complete ? 'completed' : 'abandoned' }
}

function endPhase(s: TimerState, now: number, cfg: TimerSettings, expired: boolean): TimerResult {
  const phase = s.phase === 'paused' ? s.pausedPhase : s.phase
  if (phase === 'focusing') {
    const saved = record(s, expired ? s.endAt : now, expired, cfg)
    return { state: expired ? beginRest(s, now, cfg) : idleTimer(s.completedInCycle), record: saved }
  }
  const event: TimerEvent = {type: 'start', title: s.title, courseId: s.courseId, fileId: s.fileId}
  const next = cfg.autoStartNext && phase !== 'idle'
    ? beginFocus(s, event, now, cfg) : idleTimer(s.completedInCycle)
  return { state: next, record: null }
}

export function timerReducer(s: TimerState, event: TimerEvent, now: number,
  cfg: TimerSettings = defaultTimerSettings): TimerResult {
  const active = s.phase !== 'idle' && s.phase !== 'paused' && s.endAt > 0
  if (active && now >= s.endAt) return endPhase(s, now, cfg, true)
  let next = copyTimer(s)
  switch (event.type) {
    case 'start':
      if (s.phase === 'idle') next = beginFocus(s, event, now, cfg)
      else if (!active && s.phase !== 'paused') {
        next.startedAt = now
        next.endAt = now + s.remainingMs
      }
      break
    case 'pause':
      if (active) {
        next.phase = 'paused'
        next.pausedPhase = s.phase
        next.remainingMs = s.endAt - now
        next.endAt = 0
      }
      break
    case 'resume':
      if (s.phase === 'paused') {
        next.phase = s.pausedPhase
        next.pausedPhase = ''
        next.endAt = now + s.remainingMs
      }
      break
    case 'tick':
      if (active) next.remainingMs = s.endAt - now
      break
    case 'skip':
    case 'finish':
      if (s.phase !== 'idle') return endPhase(s, now, cfg, false)
      break
    case 'reset':
      return { state: idleTimer(), record: record(s, now, false, cfg) }
  }
  return { state: next, record: null }
}
