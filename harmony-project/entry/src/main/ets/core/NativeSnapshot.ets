// 在读写边界校验原生快照，拒绝损坏数据并剔除业务文件中的密钥。
import { StudySeed, AiSettings, StudyFile, TimerSettings } from '../model/Models'
import { validateSemester, validatePeriods, validateCourse } from './NativeStudy'

function requireValue(valid: boolean): void {
  if (!valid) throw new Error('本机学习数据不完整或字段无效，原始数据已保留')
}

function strings(values: string[]): boolean {
  return Array.isArray(values) && values.every(value => typeof value === 'string')
}

function nonnegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0
}

function optionalText(value?: string): boolean {
  return value === undefined || typeof value === 'string'
}

function unique(ids: string[]): void {
  requireValue(ids.every(id => typeof id === 'string' && id.trim().length > 0) &&
    new Set<string>(ids).size === ids.length)
}

export function validateTimerSettings(settings: TimerSettings): void {
  requireValue(!!settings && Number.isInteger(settings.focusMinutes) && settings.focusMinutes >= 1 &&
    Number.isInteger(settings.shortBreakMinutes) &&
    settings.shortBreakMinutes >= 1 &&
    Number.isInteger(settings.longBreakMinutes) && settings.longBreakMinutes >= 1 &&
    Number.isInteger(settings.longBreakEvery) &&
    settings.longBreakEvery >= 1 &&
    typeof settings.autoStartNext === 'boolean' && typeof settings.soundOn === 'boolean')
}

export function validateAiSettings(settings: AiSettings): void {
  requireValue(!!settings && typeof settings.useMock === 'boolean' &&
    typeof settings.preset === 'string' && typeof settings.baseUrl === 'string' &&
    typeof settings.model === 'string' && typeof settings.apiKey === 'string' &&
    Number.isFinite(settings.temperature) && settings.temperature >= 0 && settings.temperature <= 2 &&
    ['auto', 'direct', 'local'].includes(settings.connectMode) && nonnegative(settings.verifiedAt) &&
    Array.isArray(settings.profiles) && !!settings.prefs)
  requireValue(typeof settings.prefs.grade === 'string' && typeof settings.prefs.major === 'string' &&
    typeof settings.prefs.style === 'string' && typeof settings.prefs.guided === 'boolean')
  settings.profiles.forEach(profile => {
    requireValue(!!profile && typeof profile.preset === 'string' && typeof profile.baseUrl === 'string' &&
      typeof profile.model === 'string' && typeof profile.apiKey === 'string')
  })
}

export function validateStudyFile(file: StudyFile): void {
  requireValue(!!file && typeof file.id === 'string' && file.id.trim().length > 0 &&
    typeof file.name === 'string' && file.name.trim().length > 0 && ['pdf', 'pptx'].includes(file.type) &&
    Number.isFinite(file.size) && file.size > 0 && Number.isInteger(file.pageCount) && file.pageCount >= 0 &&
    Number.isInteger(file.lastPage) && file.lastPage >= 1 && (file.pageCount === 0 || file.lastPage <= file.pageCount) &&
    nonnegative(file.lastOpenedAt) && nonnegative(file.createdAt) && optionalText(file.courseId))
}

export function validateSeed(seed: StudySeed): void {
  requireValue(!!seed && !!seed.semester && Array.isArray(seed.courses) && Array.isArray(seed.sessions) &&
    Array.isArray(seed.files) && Array.isArray(seed.notes) && Array.isArray(seed.snippets) &&
    Array.isArray(seed.conversations))
  const term = seed.semester
  requireValue(typeof term.startDate === 'string' && Number.isInteger(term.totalWeeks) &&
    term.totalWeeks >= 1 && term.totalWeeks <= 53 && Array.isArray(term.periods))
  if (term.startDate) validateSemester(term)
  else if (term.periods.length) validatePeriods(term.periods)
  requireValue(!!term.startDate || seed.courses.length === 0)
  seed.courses.forEach(course => {
    requireValue(!!course && typeof course.id === 'string' && typeof course.name === 'string' &&
      typeof course.teacher === 'string' && typeof course.location === 'string' &&
      typeof course.color === 'string' && nonnegative(course.createdAt) && nonnegative(course.updatedAt) &&
      Array.isArray(course.sessions))
    course.sessions.forEach(session => {
      requireValue(!!session && Array.isArray(session.weeks))
    })
    // 冲突属于编辑时的提示，不把已有的重叠课程当作存储损坏。
    validateCourse(course, term, [], false)
  })
  validateTimerSettings(seed.timerSettings)
  const timer = seed.timerState
  requireValue(!!timer && ['idle', 'focusing', 'paused', 'shortBreak', 'longBreak'].includes(timer.phase) &&
    typeof timer.pausedPhase === 'string' && typeof timer.title === 'string' &&
    nonnegative(timer.endAt) && nonnegative(timer.remainingMs) && nonnegative(timer.startedAt) &&
    Number.isInteger(timer.completedInCycle) && timer.completedInCycle >= 0 &&
    optionalText(timer.courseId) && optionalText(timer.fileId) &&
    (timer.plannedMinutes === undefined || (Number.isInteger(timer.plannedMinutes) &&
      timer.plannedMinutes >= 1)))
  if (timer.phase === 'paused') {
    requireValue(['focusing', 'shortBreak', 'longBreak'].includes(timer.pausedPhase) && timer.endAt === 0)
  } else {
    requireValue(timer.pausedPhase === '')
    if (timer.phase === 'idle') requireValue(timer.endAt === 0 && timer.remainingMs === 0)
    if (timer.phase === 'focusing') requireValue(timer.endAt > 0)
  }
  seed.sessions.forEach(row => {
    requireValue(!!row && typeof row.id === 'string' && typeof row.title === 'string' &&
      Number.isInteger(row.plannedMinutes) && row.plannedMinutes >= 1 &&
      nonnegative(row.actualSeconds) && nonnegative(row.startedAt) && nonnegative(row.endedAt) &&
      row.endedAt >= row.startedAt && ['completed', 'abandoned'].includes(row.status) &&
      optionalText(row.courseId) && optionalText(row.fileId))
  })
  seed.files.forEach(file => { validateStudyFile(file) })
  seed.notes.forEach(note => {
    requireValue(!!note && typeof note.id === 'string' && typeof note.title === 'string' &&
      typeof note.content === 'string' && strings(note.tags) && nonnegative(note.createdAt) &&
      nonnegative(note.updatedAt) && optionalText(note.courseId) &&
      (note.pinned === undefined || typeof note.pinned === 'boolean'))
    if (note.anchor !== undefined) requireValue(!!note.anchor && typeof note.anchor.fileId === 'string' &&
      note.anchor.fileId.length > 0 && Number.isInteger(note.anchor.page) && note.anchor.page > 0)
  })
  seed.snippets.forEach(row => {
    requireValue(!!row && typeof row.id === 'string' && typeof row.title === 'string' &&
      typeof row.language === 'string' && typeof row.code === 'string' &&
      typeof row.description === 'string' && strings(row.tags) && typeof row.starred === 'boolean' &&
      Number.isInteger(row.useCount) && row.useCount >= 0 && nonnegative(row.createdAt) &&
      nonnegative(row.updatedAt) && optionalText(row.courseId))
  })
  seed.conversations.forEach(row => {
    requireValue(!!row && typeof row.id === 'string' && typeof row.title === 'string' &&
      nonnegative(row.updatedAt) && Array.isArray(row.messages))
    row.messages.forEach(message => {
      requireValue(!!message && typeof message.id === 'string' &&
        ['user', 'assistant', 'system'].includes(message.role) && typeof message.content === 'string' &&
        nonnegative(message.createdAt) && optionalText(message.error))
    })
    unique(row.messages.map(message => message.id))
  })
  unique(seed.courses.map(row => row.id))
  unique(seed.sessions.map(row => row.id))
  unique(seed.files.map(row => row.id))
  unique(seed.notes.map(row => row.id))
  unique(seed.snippets.map(row => row.id))
  unique(seed.conversations.map(row => row.id))
  validateAiSettings(seed.aiSettings)
}

export function parseSeed(text: string): StudySeed {
  let seed: StudySeed
  try { seed = JSON.parse(text) as StudySeed }
  catch { throw new Error('本机学习数据无法解析，原始数据已保留') }
  validateSeed(seed)
  return seed
}

export function serializeSeed(seed: StudySeed): string {
  validateSeed(seed)
  const data = JSON.parse(JSON.stringify(seed)) as StudySeed
  data.aiSettings.apiKey = ''
  data.aiSettings.profiles.forEach(profile => { profile.apiKey = '' })
  return JSON.stringify(data)
}

export function parseAiSettings(text: string): AiSettings {
  let settings: AiSettings
  try { settings = JSON.parse(text) as AiSettings }
  catch { throw new Error('AI 连接配置无法读取，请重新保存连接') }
  validateAiSettings(settings)
  return settings
}
