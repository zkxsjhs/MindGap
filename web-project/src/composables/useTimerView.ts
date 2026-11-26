// 番茄钟的显示数据：剩余时间、进度和阶段名称。顶栏、首页卡片和专注页共用。
import { computed } from 'vue'
import { useTimerStore } from '../stores/timer'
import { useNow, formatClock } from './useNow'

export const phaseNames: Record<string, string> = {
  idle: '准备专注',
  focusing: '专注中',
  paused: '已暂停',
  shortBreak: '短休息',
  longBreak: '长休息',
}

export function useTimerView(interval = 500) {
  const timer = useTimerStore()
  const now = useNow(interval)
  const state = computed(() => timer.timerState)
  const running = computed(() => state.value.endAt > 0 && state.value.phase !== 'paused')
  // 暂停时按原阶段显示
  const phase = computed(() =>
    state.value.phase === 'paused' ? state.value.pausedPhase || 'focusing' : state.value.phase,
  )
  const isBreak = computed(() => phase.value === 'shortBreak' || phase.value === 'longBreak')
  const totalMs = computed(() => {
    const s = timer.settings
    const minutes =
      phase.value === 'shortBreak'
        ? s.shortBreakMinutes
        : phase.value === 'longBreak'
          ? s.longBreakMinutes
          : state.value.plannedMinutes || s.focusMinutes
    return minutes * 60000
  })
  const remainingMs = computed(() => {
    if (state.value.phase === 'idle') return timer.settings.focusMinutes * 60000
    if (running.value) return Math.max(0, state.value.endAt - now.value)
    // 休息阶段等待开始时 endAt 为 0
    return state.value.remainingMs || totalMs.value
  })
  const progress = computed(() =>
    state.value.phase === 'idle'
      ? 0
      : Math.min(1, Math.max(0, 1 - remainingMs.value / totalMs.value)),
  )
  const clock = computed(() => formatClock(remainingMs.value))
  const label = computed(() => phaseNames[state.value.phase] ?? '')
  const active = computed(() => state.value.phase !== 'idle')
  return {
    timer,
    state,
    running,
    phase,
    isBreak,
    remainingMs,
    totalMs,
    progress,
    clock,
    label,
    active,
    now,
  }
}
