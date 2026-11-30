// @vitest-environment jsdom
// 从真实领域种子恢复本机快照，覆盖深层类型、可选关联字段、低版本快照和损坏快照的退路。
import { beforeEach, expect, it } from 'vitest'
import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import { SNAPSHOT_VERSION, unpack } from '../plugins/snapshot'
import { persist } from '../plugins/persist'
import { useSettingsStore } from '../stores/settings'
import { useTimerStore } from '../../timeline/stores/timer'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { seed } from '../services/seed'
import { migrate } from '../plugins/migrate'
import legacy from './fixtures/legacy-demo-v1.json'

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

it('读取没有版本号的裸对象并逐层补齐设置，恢复结果与默认值各自独立', () => {
  const settings = structuredClone(seed.aiSettings)
  localStorage.setItem('mindgap:settings', JSON.stringify({ ai: { model: '历史模型' } }))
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
  const key = 'mindgap:timer'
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
  const key = 'mindgap:timer'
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
  const note = {
    id: 'n',
    title: '队列',
    content: '先进先出',
    courseId: 'ds',
    tags: ['线性表'],
    anchor: { fileId: 'slides', page: 2 },
    createdAt: 1,
    updatedAt: 2,
  }
  const bare = { ...note, anchor: undefined, courseId: undefined }
  const chat = {
    id: 'c',
    title: '课堂提问',
    updatedAt: 1,
    messages: [{ id: 'm', role: 'assistant', content: '摘要', createdAt: 1, error: '网络中断' }],
  }
  const initial = { notes: [] as unknown[], conversations: [] as unknown[] }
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

it('空白初始数据不含任何预设课程、课件、笔记，AI 默认未连接', () => {
  for (const key of ['courses', 'sessions', 'files', 'notes', 'snippets', 'conversations'] as const)
    expect(seed[key]).toEqual([])
  expect(seed.aiSettings.apiKey).toBe('')
  expect(seed.aiSettings.useMock).toBe(false)
})

it('升级最早版本的快照时只移除演示记录，用户自己的数据和关联保持不变', () => {
  const demo = legacy as unknown as Record<string, unknown[]> & { semester: { startDate: string } }
  const mine = {
    id: 'my-course',
    name: '编译原理',
    teacher: '',
    location: '',
    color: '#2f6fd0',
    sessions: [{ dayOfWeek: 2, startPeriod: 1, endPeriod: 2, weeks: [1, 2, 3] }],
    createdAt: 1,
    updatedAt: 1,
  }
  const schedule = migrate('schedule', 1, {
    semester: demo.semester,
    courses: [...demo.courses, mine],
  })
  expect(schedule.courses).toEqual([mine])
  expect(schedule.configured).toBe(false)

  const demoNote = demo.notes[0] as { courseId: string }
  const myNote = {
    id: 'my-note',
    title: '自己的笔记',
    content: '',
    tags: [],
    courseId: demoNote.courseId,
    createdAt: 1,
    updatedAt: 1,
  }
  const notes = migrate('notes', 1, { notes: [...demo.notes, myNote] })
  expect(notes.notes).toEqual(
    [{ ...myNote, courseId: undefined }].map((n) => JSON.parse(JSON.stringify(n))),
  )

  const settings = migrate('settings', 1, {
    ai: { ...seed.aiSettings, useMock: true, connectMode: 'devProxy' },
  })
  expect(settings.ai).toMatchObject({ useMock: false, connectMode: 'auto' })
  // 当前版本的数据原样返回，不做任何处理
  expect(migrate('schedule', SNAPSHOT_VERSION, { courses: demo.courses }).courses).toBe(
    demo.courses,
  )
})

it('通过持久化插件打开最早版本的快照：演示课程被移除，并以当前版本写回', () => {
  const demo = legacy as unknown as { semester: unknown; courses: unknown[] }
  localStorage.setItem(
    'mindgap:schedule',
    JSON.stringify({ version: 1, data: { semester: demo.semester, courses: demo.courses } }),
  )
  const pinia = freshPinia()
  try {
    const schedule = useScheduleStore(pinia)
    expect(schedule.courses).toEqual([])
    expect(schedule.configured).toBe(false)
    expect(JSON.parse(localStorage.getItem('mindgap:schedule')!).version).toBe(SNAPSHOT_VERSION)
  } finally {
    disposePinia(pinia)
  }
})
