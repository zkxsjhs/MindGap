// @vitest-environment jsdom
// 从真实领域种子恢复历史快照，覆盖深层类型、可选关联字段和损坏快照的退路。
import { beforeEach, expect, it } from 'vitest'
import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import { unpack } from '../src/plugins/snapshot'
import { persist } from '../src/plugins/persist'
import { useSettingsStore } from '../src/stores/settings'
import { useTimerStore } from '../src/stores/timer'
import { seed } from '../src/services/seed'

function freshPinia() {
  const pinia = createPinia().use(persist)
  createApp({}).use(pinia)
  return pinia
}
beforeEach(() => localStorage.clear())

it.each([{ ai: null }, { ai: { prefs: null } }, { ai: { prefs: { guided: [] } } }])(
  '拒绝 AI 设置中类型损坏的嵌套字段',
  (snapshot) => {
    expect(() => unpack(JSON.stringify(snapshot), { ai: seed.aiSettings })).toThrow()
  },
)

it('读取旧版裸对象并逐层补齐设置，恢复结果与默认值各自独立', () => {
  const settings = structuredClone(seed.aiSettings)
  localStorage.setItem('studydock:settings', JSON.stringify({ ai: { model: '历史模型' } }))
  const pinia = freshPinia()
  try {
    const store = useSettingsStore(pinia)
    expect(store.ai).toEqual({ ...settings, model: '历史模型' })
    store.ai.prefs.major = '数字媒体'
    expect(seed.aiSettings.prefs.major).toBe(settings.prefs.major)
    const partial = unpack(JSON.stringify({ ai: { prefs: { major: '统计学' } } }), { ai: settings })
    expect(partial.ai).toEqual({ ...settings, prefs: { ...settings.prefs, major: '统计学' } })
  } finally {
    disposePinia(pinia)
  }
})

it('计时中保存的可选关联得到保留，下一份快照省略时使用最初的数据形状', () => {
  const key = 'studydock:timer'
  const active = {
    ...seed.timerState,
    phase: 'focusing',
    courseId: 'ds',
    fileId: 'slides',
    plannedMinutes: 30,
    endAt: 7_200_000,
  }
  localStorage.setItem(key, JSON.stringify({ version: 1, data: { timerState: active } }))
  const pinia = freshPinia()
  try {
    const timer = useTimerStore(pinia)
    expect(timer.timerState).toEqual(active)
    const idle = JSON.stringify({ timerState: { phase: 'idle' } })
    localStorage.setItem(key, idle)
    window.dispatchEvent(
      new StorageEvent('storage', { key, newValue: idle, storageArea: localStorage }),
    )
    expect(timer.timerState).toEqual(seed.timerState)
    expect(timer.timerState).not.toHaveProperty('plannedMinutes')
  } finally {
    disposePinia(pinia)
  }
})

it('损坏的 timerState 备份原文，保留能工作的整份初始状态', () => {
  const key = 'studydock:timer'
  const raw = JSON.stringify({
    version: 1,
    data: { settings: { focusMinutes: 100 }, timerState: null },
  })
  localStorage.setItem(key, raw)
  const pinia = freshPinia()
  try {
    const timer = useTimerStore(pinia)
    expect(timer.timerState).toEqual(seed.timerState)
    expect(timer.settings).toEqual(seed.timerSettings)
    expect(localStorage.getItem(key + ':recovery')).toBe(raw)
  } finally {
    disposePinia(pinia)
  }
})

it('检验列表内的必填、可选字段和空种子的聊天记录，允许无锚点笔记', () => {
  const bare = { ...seed.notes[0], anchor: undefined, courseId: undefined }
  const chat = {
    id: 'c',
    title: '课堂提问',
    updatedAt: 1,
    messages: [{ id: 'm', role: 'assistant', content: '摘要', createdAt: 1, error: '网络中断' }],
  }
  const initial = { notes: seed.notes, conversations: seed.conversations }
  const saved = unpack(JSON.stringify({ notes: [bare], conversations: [chat] }), initial)
  expect(saved.conversations).toEqual([chat])
  expect(saved.notes).toEqual([JSON.parse(JSON.stringify(bare))])
  expect(() =>
    unpack(JSON.stringify({ notes: [{ ...bare, anchor: { page: null, fileId: 'ds' } }] }), initial),
  ).toThrow()
  expect(() =>
    unpack(JSON.stringify({ conversations: [{ ...chat, messages: [null] }] }), initial),
  ).toThrow()
})
