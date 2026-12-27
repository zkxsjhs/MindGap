// 本机用户：每个用户有自己的一份数据，课程、笔记和课件都分开保存。
// 名单在 localStorage 的 mindgap:users；用户数据的键以 mindgap:u:<用户 id>: 开头，课件放在各自的 IndexedDB。
// 当前用户只记在本标签页（sessionStorage），刷新页面不用重选；重新启动时检查用户状态。
// 密码只用来防止别人误进你的书桌：数据仍以明文保存在本机，不是加密。
import { shallowRef } from 'vue'
import { makeLock, type UserLock } from './userLock'

export { checkPassword, passwordSupported, type UserLock } from './userLock'

export interface LocalUser {
  id: string
  name: string
  /** 头像颜色，取栏目色之一，见 USER_TONES */
  tone: string
  createdAt: number
  lastActiveAt: number
  lock?: UserLock
  /** 新建时接管了未分用户的课件，下次进入时搬进自己的课件库 */
  adoptFiles?: boolean
}

interface Registry {
  users: LocalUser[]
  lastUserId: string
}

const REGISTRY_KEY = 'mindgap:users'
const SESSION_KEY = 'mindgap:session'
const PREFIX = 'mindgap:'
const USER_PREFIX = 'mindgap:u:'
const unassignedStores = new Set(['schedule', 'timer', 'files', 'notes', 'snippets', 'settings'])
export const USER_TONES = ['today', 'schedule', 'focus', 'library', 'notes', 'snippets'] as const
export const TONE_NAMES: Record<string, string> = {
  today: '橙色',
  schedule: '蓝色',
  focus: '红色',
  library: '紫色',
  notes: '玫红色',
  snippets: '青色',
}
export const NAME_MAX = 16

let activeId = ''
/** 当前用户的资料（名字、颜色、是否有密码），改名或改密码后自动更新 */
export const currentUser = shallowRef<LocalUser>()

function readRegistry(): Registry {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY)
    const parsed = raw ? (JSON.parse(raw) as { data?: Partial<Registry> }).data : undefined
    const users = Array.isArray(parsed?.users)
      ? parsed.users.filter((u) => u && typeof u.id === 'string' && typeof u.name === 'string')
      : []
    return { users, lastUserId: typeof parsed?.lastUserId === 'string' ? parsed.lastUserId : '' }
  } catch {
    return { users: [], lastUserId: '' }
  }
}

function writeRegistry(registry: Registry) {
  localStorage.setItem(REGISTRY_KEY, JSON.stringify({ version: 1, data: registry }))
}

function readSession(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY)
  } catch {
    return null
  }
}

function writeSession(value: string) {
  try {
    sessionStorage.setItem(SESSION_KEY, value)
  } catch {
    /* 无痕模式等环境下只在本次页面内生效 */
  }
}

/** 按最近使用排序的用户名单 */
export function listUsers(): LocalUser[] {
  return [...readRegistry().users].sort((a, b) => b.lastActiveAt - a.lastActiveAt)
}

export function findUser(id: string) {
  return readRegistry().users.find((u) => u.id === id)
}

export function lastUserId() {
  return readRegistry().lastUserId
}

/** 当前用户的 id。还没选用户（例如单元测试）时为空，数据键不带用户前缀。 */
export function activeUserId() {
  return activeId
}

export function activeUser() {
  return activeId ? findUser(activeId) : undefined
}

/** 当前用户名下的存储键 */
export function userStorageKey(name: string) {
  return activeId ? USER_PREFIX + activeId + ':' + name : PREFIX + name
}

/** 当前用户的课件数据库名 */
export function userFilesDbName(id = activeId) {
  return id ? 'mindgap-files-' + id : 'mindgap-files'
}

/**
 * 打开页面时决定进入哪个用户：本标签页已选过就直接进入；
 * 只有一个没设密码的用户时也直接进入；其余情况返回空，先显示选择用户的页面。
 */
export function startUser(): string {
  const session = readSession()
  const { users } = readRegistry()
  let id = ''
  if (session && users.some((u) => u.id === session)) id = session
  else if (session === null && users.length === 1 && !users[0]!.lock) id = users[0]!.id
  if (id) {
    activeId = id
    touch(id)
    currentUser.value = findUser(id)
  }
  return id
}

function touch(id: string) {
  const registry = readRegistry()
  const user = registry.users.find((u) => u.id === id)
  if (!user) return
  user.lastActiveAt = Date.now()
  registry.lastUserId = id
  writeSession(id)
  try {
    writeRegistry(registry)
  } catch {
    // 本机空间不足时，仍可进入书桌导出备份。
  }
}

/** 进入某个用户的书桌：记在本标签页，然后从「今日」重新载入页面 */
export function enterUser(id: string) {
  touch(id)
  reloadHome()
}

/** 回到选择用户的页面 */
export function leaveUser() {
  writeSession('')
  reloadHome()
}

// 换人时不沿用上一个人停留的页面（例如他的某条笔记），统一回到首页
function reloadHome() {
  history.replaceState(null, '', '#/')
  location.reload()
}

function newId() {
  return 'u' + crypto.randomUUID().replace(/-/g, '').slice(0, 12)
}

export function validateName(name: string, exceptId = '') {
  const value = name.trim()
  if (!value) return '请填写用户名'
  if (value.length > NAME_MAX) return '用户名最多 ' + NAME_MAX + ' 个字'
  if (readRegistry().users.some((u) => u.id !== exceptId && u.name === value))
    return '已经有叫「' + value + '」的用户了'
  return ''
}

/** 不属于任何用户的旧数据键（引入多用户之前保存的） */
function unassignedKeys() {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith(PREFIX) || key.startsWith(USER_PREFIX)) continue
    if (unassignedStores.has(key.slice(PREFIX.length))) keys.push(key)
  }
  return keys
}

/** 本机有没有还没归属任何用户的学习数据 */
export function hasUnassignedData() {
  return readRegistry().users.length === 0 && unassignedKeys().length > 0
}

export async function createUser(input: { name: string; tone: string; password?: string }) {
  const problem = validateName(input.name)
  if (problem) throw new Error(problem)
  const registry = readRegistry()
  const now = Date.now()
  const user: LocalUser = {
    id: newId(),
    name: input.name.trim(),
    tone: (USER_TONES as readonly string[]).includes(input.tone) ? input.tone : USER_TONES[0],
    createdAt: now,
    lastActiveAt: now,
  }
  if (input.password) user.lock = await makeLock(input.password)
  // 只给第一个用户接管旧文档。创建失败时还原原键，以便清理空间后重试。
  const keys = registry.users.length ? [] : unassignedKeys()
  if (keys.length) user.adoptFiles = true
  registry.users.push(user)
  const moved: [string, string, string][] = []
  try {
    for (const key of keys) {
      const value = localStorage.getItem(key)
      if (value === null) continue
      const target = USER_PREFIX + user.id + ':' + key.slice(PREFIX.length)
      moved.push([key, target, value])
      localStorage.removeItem(key)
      localStorage.setItem(target, value)
    }
    writeRegistry(registry)
  } catch {
    for (const [key, target, value] of moved.reverse()) {
      localStorage.removeItem(target)
      localStorage.setItem(key, value)
    }
    throw new Error('无法创建用户，请检查设备存储空间后重试。')
  }
  return user
}

export function updateUser(id: string, change: { name?: string; tone?: string }) {
  const registry = readRegistry()
  const user = registry.users.find((u) => u.id === id)
  if (!user) throw new Error('找不到这个用户')
  if (change.name !== undefined) {
    const problem = validateName(change.name, id)
    if (problem) throw new Error(problem)
    user.name = change.name.trim()
  }
  if (change.tone && (USER_TONES as readonly string[]).includes(change.tone))
    user.tone = change.tone
  writeRegistry(registry)
  if (id === activeId) currentUser.value = { ...user }
  return user
}

/** 设置或取消密码；password 为空表示取消 */
export async function setPassword(id: string, password: string) {
  const lock = password ? await makeLock(password) : undefined
  const registry = readRegistry()
  const user = registry.users.find((u) => u.id === id)
  if (!user) throw new Error('找不到这个用户')
  if (lock) user.lock = lock
  else delete user.lock
  writeRegistry(registry)
  if (id === activeId) currentUser.value = { ...user }
}

export function finishAdoption(id: string) {
  const registry = readRegistry()
  const user = registry.users.find((u) => u.id === id)
  if (!user?.adoptFiles) return
  delete user.adoptFiles
  writeRegistry(registry)
}

/** 删除用户和他名下的全部数据（课件数据库由调用方先删除） */
export function removeUserRecord(id: string) {
  const prefix = USER_PREFIX + id + ':'
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(prefix)) keys.push(key)
  }
  keys.forEach((key) => localStorage.removeItem(key))
  const registry = readRegistry()
  registry.users = registry.users.filter((u) => u.id !== id)
  if (registry.lastUserId === id) registry.lastUserId = registry.users[0]?.id ?? ''
  writeRegistry(registry)
}

/** 当前用户名下的全部存储键（清空数据时使用） */
export function activeUserKeys() {
  const prefix = activeId ? USER_PREFIX + activeId + ':' : PREFIX
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(prefix)) continue
    if (!activeId && (key.startsWith(USER_PREFIX) || key === REGISTRY_KEY || key === SESSION_KEY))
      continue
    keys.push(key)
  }
  return keys
}
