// 状态经 JSON 往返模拟页面刷新和应用重启，所有测试都使用虚拟时间戳。
import { expect, it } from 'vitest'
import cases from '../../shared/test-cases.json'
import {
  defaultTimerSettings,
  idleTimer,
  timerReducer,
  type TimerEventType,
} from '../src/core/timer'
import type { FocusSession, TimerState } from '../src/types/models'

const epoch = Date.UTC(2026, 10, 23)

it.each(cases.timer)('$name', (row) => {
  let state = idleTimer()
  let record: FocusSession | null = null
  for (const [type, offset] of row.events) {
    const restored = JSON.parse(JSON.stringify(state)) as TimerState
    const result = timerReducer(restored, { type: type as TimerEventType }, epoch + Number(offset))
    state = result.state
    record = result.record ?? record
  }
  expect(state.phase).toBe(row.phase)
  expect(record?.actualSeconds ?? 0).toBe(row.seconds)
  expect(record?.status ?? '').toBe(row.status)
})

it('每满一轮进入长休，休息不产生学习记录', () => {
  const initial = idleTimer(defaultTimerSettings.longBreakEvery - 1)
  const focus = timerReducer(initial, { type: 'start', title: '复习' }, epoch).state
  const first = timerReducer(focus, { type: 'tick' }, focus.endAt)
  expect(first.state.phase).toBe('longBreak')
  expect(first.state.completedInCycle).toBe(0)
  expect(first.state.endAt).toBe(0)
  const rest = timerReducer(first.state, { type: 'start' }, focus.endAt).state
  expect(rest.remainingMs).toBe(900_000)
  expect(timerReducer(rest, { type: 'tick' }, rest.endAt)).toEqual({
    state: idleTimer(),
    record: null,
  })
})

it('自动进入休息并能继续下一次专注', () => {
  const settings = { ...defaultTimerSettings, autoStartNext: true }
  const focus = timerReducer(
    idleTimer(),
    { type: 'start', title: '练习', fileId: 'demo-pdf' },
    epoch,
    settings,
  ).state
  const rest = timerReducer(focus, { type: 'tick' }, focus.endAt, settings).state
  expect(rest.endAt).toBe(focus.endAt + 300_000)
  const next = timerReducer(rest, { type: 'tick' }, rest.endAt, settings)
  expect(next.record).toBeNull()
  expect(next.state).toMatchObject({ phase: 'focusing', title: '练习', fileId: 'demo-pdf' })
})

it('启动后修改设置，对本轮仍按启动时的时长记账', () => {
  const focus = timerReducer(idleTimer(), { type: 'start' }, epoch).state
  const result = timerReducer(focus, { type: 'finish' }, epoch + 70_000, {
    ...defaultTimerSettings,
    focusMinutes: 10,
  })
  expect(result.record).toMatchObject({ plannedMinutes: 25, actualSeconds: 70 })
})
