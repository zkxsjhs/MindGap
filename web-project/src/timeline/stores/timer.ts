// 所有页面共用同一个状态机。只在到期时写入 tick，避免每秒刷新存储。
import { defineStore } from 'pinia'
import { timerReducer } from '../core/timer'
import { seed } from '../../shell/services/seed'
import { notifyTimer, prepareChime } from '../services/notify'
import type { FocusSession, TimerSettings, TimerState } from '../../shell/types/models'

export const useTimerStore = defineStore('timer', {
  state: () => ({
    timerState: structuredClone(seed.timerState) as TimerState,
    settings: structuredClone(seed.timerSettings) as TimerSettings,
    sessions: [] as FocusSession[],
  }),
  getters: {
    running: (state) => state.timerState.endAt > 0 && state.timerState.phase !== 'paused',
  },
  actions: {
    async dispatch(event: Parameters<typeof timerReducer>[1], now?: number) {
      if (
        event.type === 'tick' &&
        (!this.timerState.endAt || (now ?? Date.now()) < this.timerState.endAt)
      )
        return
      if (this.settings.soundOn && (event.type === 'start' || event.type === 'resume'))
        void prepareChime()
      const change = () => {
        const at = now ?? Date.now()
        const expired = this.timerState.endAt > 0 && at >= this.timerState.endAt
        const label = this.timerState.phase === 'focusing' ? '专注结束，可以休息了' : '休息结束'
        const result = timerReducer(this.timerState, event, at, this.settings)
        if (result.state === this.timerState && !result.record) return
        this.$patch((state) => {
          state.timerState = result.state
          if (result.record) state.sessions.unshift(result.record)
        })
        if (expired) notifyTimer(label, this.settings.soundOn)
      }
      if (this.$withTimerLock) await this.$withTimerLock(change)
      else change()
    },
    removeSession(id: string) {
      const index = this.sessions.findIndex((row) => row.id === id)
      if (index < 0) return undefined
      return { session: this.sessions.splice(index, 1)[0], index }
    },
    restoreSession(session: FocusSession, index: number) {
      if (!this.sessions.some((row) => row.id === session.id))
        this.sessions.splice(Math.min(index, this.sessions.length), 0, session)
    },
    async saveSettings(settings: TimerSettings) {
      const change = () => {
        if (this.timerState.phase === 'idle') this.settings = { ...settings }
      }
      if (this.$withTimerLock) await this.$withTimerLock(change)
      else change()
    },
  },
})
