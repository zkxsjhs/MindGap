// 时间由调用者传入，状态变更和学习记录一起返回，便于离线恢复与测试。
import type { FocusSession, TimerSettings, TimerState } from '../../shell/types/models'

export const defaultTimerSettings: TimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  autoStartNext: false,
  soundOn: false,
}

export type TimerEventType = 'start' | 'pause' | 'resume' | 'skip' | 'finish' | 'reset' | 'tick'
export interface TimerEvent {
  type: TimerEventType
  title?: string
  courseId?: string
  fileId?: string
}
export interface TimerResult {
  state: TimerState
  record: FocusSession | null
}

export function idleTimer(completedInCycle = 0): TimerState {
  return {
    phase: 'idle',
    pausedPhase: '',
    endAt: 0,
    remainingMs: 0,
    startedAt: 0,
    completedInCycle,
    title: '',
  }
}

function beginFocus(
  previous: TimerState,
  event: TimerEvent,
  now: number,
  settings: TimerSettings,
): TimerState {
  const duration = settings.focusMinutes * 60_000
  return {
    ...idleTimer(previous.completedInCycle),
    phase: 'focusing',
    startedAt: now,
    endAt: now + duration,
    remainingMs: duration,
    plannedMinutes: settings.focusMinutes,
    title: event.title?.trim() || '学习专注',
    courseId: event.courseId,
    fileId: event.fileId,
  }
}

function restAfterFocus(previous: TimerState, now: number, settings: TimerSettings): TimerState {
  const count = previous.completedInCycle + 1
  const long = count >= settings.longBreakEvery
  const duration = (long ? settings.longBreakMinutes : settings.shortBreakMinutes) * 60_000
  return {
    ...previous,
    phase: long ? 'longBreak' : 'shortBreak',
    pausedPhase: '',
    completedInCycle: long ? 0 : count,
    remainingMs: duration,
    endAt: settings.autoStartNext ? now + duration : 0,
    startedAt: settings.autoStartNext ? now : 0,
  }
}

function focusRecord(
  state: TimerState,
  end: number,
  complete: boolean,
  settings: TimerSettings,
): FocusSession | null {
  const phase = state.phase === 'paused' ? state.pausedPhase : state.phase
  if (phase !== 'focusing') return null
  const plannedMinutes = state.plannedMinutes ?? settings.focusMinutes
  const plannedMs = plannedMinutes * 60_000
  const left = state.phase === 'paused' ? state.remainingMs : Math.max(0, state.endAt - end)
  const actualSeconds = Math.floor(Math.max(0, plannedMs - left) / 1000)
  if (!complete && actualSeconds < 60) return null
  return {
    id: 'focus-' + state.startedAt,
    title: state.title,
    courseId: state.courseId,
    fileId: state.fileId,
    plannedMinutes,
    actualSeconds,
    startedAt: state.startedAt,
    endedAt: end,
    status: complete ? 'completed' : 'abandoned',
  }
}

function endPhase(
  state: TimerState,
  now: number,
  settings: TimerSettings,
  expired: boolean,
): TimerResult {
  const phase = state.phase === 'paused' ? state.pausedPhase : state.phase
  if (phase === 'focusing') {
    const record = focusRecord(state, expired ? state.endAt : now, expired, settings)
    return {
      record,
      state: expired ? restAfterFocus(state, now, settings) : idleTimer(state.completedInCycle),
    }
  }
  const next =
    settings.autoStartNext && phase !== 'idle'
      ? beginFocus(
          state,
          { type: 'start', title: state.title, courseId: state.courseId, fileId: state.fileId },
          now,
          settings,
        )
      : idleTimer(state.completedInCycle)
  return { state: next, record: null }
}

export function timerReducer(
  state: TimerState,
  event: TimerEvent,
  now: number,
  settings = defaultTimerSettings,
): TimerResult {
  const active = state.phase !== 'idle' && state.phase !== 'paused' && state.endAt > 0
  // 浏览器后台会节流 tick。先结算已到期阶段，再响应按钮，防止把完成的专注误记为中止。
  if (active && now >= state.endAt) return endPhase(state, now, settings, true)
  let next = state
  switch (event.type) {
    case 'start':
      if (state.phase === 'idle') next = beginFocus(state, event, now, settings)
      else if (!active && state.phase !== 'paused') {
        next = { ...state, startedAt: now, endAt: now + state.remainingMs }
      }
      break
    case 'pause':
      if (active)
        next = {
          ...state,
          phase: 'paused',
          pausedPhase: state.phase,
          remainingMs: state.endAt - now,
          endAt: 0,
        }
      break
    case 'resume':
      if (state.phase === 'paused')
        next = {
          ...state,
          phase: state.pausedPhase,
          pausedPhase: '',
          endAt: now + state.remainingMs,
        }
      break
    case 'tick':
      if (active) next = { ...state, remainingMs: state.endAt - now }
      break
    case 'finish':
    case 'skip':
      if (state.phase !== 'idle') return endPhase(state, now, settings, false)
      break
    case 'reset':
      return { state: idleTimer(), record: focusRecord(state, now, false, settings) }
  }
  return { state: next, record: null }
}
