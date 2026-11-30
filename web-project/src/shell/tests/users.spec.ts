// @vitest-environment jsdom
// 本机用户：数据按用户分开保存、第一个用户接管已有数据、密码校验、启动时自动进入的规则和删除用户。
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import { persist, storageKey } from '../plugins/persist'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { useNotesStore } from '../../notes-code-ai/stores/notes'
import legacy from './fixtures/legacy-demo-v1.json'
import {
  activeUserKeys,
  checkPassword,
  createUser,
  findUser,
  hasUnassignedData,
  listUsers,
  removeUserRecord,
  setActiveUserForTest,
  setPassword,
  startUser,
  updateUser,
  userFilesDbName,
  userStorageKey,
  validateName,
} from '../services/users'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  setActiveUserForTest('')
})
afterEach(() => setActiveUserForTest(''))

function freshPinia() {
  const pinia = createPinia().use(persist)
  createApp({}).use(pinia)
  return pinia
}

it('没选用户时沿用不带前缀的键；选了用户后每个 store 都存在自己名下', async () => {
  expect(userStorageKey('notes')).toBe('mindgap:notes')
  expect(userFilesDbName()).toBe('mindgap-files')
  const a = await createUser({ name: '小王', tone: 'schedule' })
  const b = await createUser({ name: '小李', tone: 'notes' })
  setActiveUserForTest(a.id)
  expect(storageKey('notes')).toBe('mindgap:u:' + a.id + ':notes')
  expect(userFilesDbName()).toBe('mindgap-files-' + a.id)

  let pinia = freshPinia()
  useScheduleStore(pinia).semester.totalWeeks = 7
  disposePinia(pinia)

  setActiveUserForTest(b.id)
  pinia = freshPinia()
  expect(useScheduleStore(pinia).semester.totalWeeks).not.toBe(7)
  disposePinia(pinia)

  setActiveUserForTest(a.id)
  pinia = freshPinia()
  expect(useScheduleStore(pinia).semester.totalWeeks).toBe(7)
  disposePinia(pinia)
})

it('第一个用户接管这台电脑上未分用户的数据，之后的用户从空白开始', async () => {
  localStorage.setItem('mindgap:notes', '{"version":2,"data":{"notes":[]}}')
  localStorage.setItem('mindgap:note-mode', 'split')
  expect(hasUnassignedData()).toBe(true)
  const first = await createUser({ name: '原来的我', tone: 'today' })
  expect(localStorage.getItem('mindgap:notes')).toBeNull()
  expect(localStorage.getItem('mindgap:u:' + first.id + ':notes')).toContain('"notes"')
  expect(localStorage.getItem('mindgap:u:' + first.id + ':note-mode')).toBe('split')
  expect(findUser(first.id)?.adoptFiles).toBe(true)
  expect(hasUnassignedData()).toBe(false)

  const second = await createUser({ name: '新同学', tone: 'focus' })
  expect(second.adoptFiles).toBeUndefined()
  setActiveUserForTest(second.id)
  expect(activeUserKeys()).toEqual([])
})

it('用户名不能为空、过长或重名', async () => {
  expect(validateName('  ')).toBe('请填写用户名')
  expect(validateName('一二三四五六七八九十一二三四五六七')).toContain('最多')
  const user = await createUser({ name: '小王', tone: 'today' })
  await expect(createUser({ name: ' 小王 ', tone: 'today' })).rejects.toThrow('已经有')
  expect(validateName('小王', user.id)).toBe('')
  expect(() => updateUser(user.id, { name: '' })).toThrow('请填写')
  expect(updateUser(user.id, { name: '王同学', tone: 'library' }).tone).toBe('library')
})

it('密码只保存摘要，校验正确和错误的密码，也可以取消', async () => {
  const user = await createUser({ name: '小王', tone: 'today', password: 'abcd1234' })
  const raw = localStorage.getItem('mindgap:users')!
  expect(raw).not.toContain('abcd1234')
  expect(await checkPassword(findUser(user.id)!, 'abcd1234')).toBe(true)
  expect(await checkPassword(findUser(user.id)!, 'wrong')).toBe(false)
  await setPassword(user.id, '')
  expect(findUser(user.id)?.lock).toBeUndefined()
  expect(await checkPassword(findUser(user.id)!, 'anything')).toBe(true)
})

it('启动时：同一标签页选过的直接进入；只有一个没密码的用户也直接进入；其余先选人', async () => {
  expect(startUser()).toBe('')
  const a = await createUser({ name: '小王', tone: 'today' })
  expect(startUser()).toBe(a.id)

  setActiveUserForTest('')
  sessionStorage.clear()
  await createUser({ name: '小李', tone: 'notes' })
  expect(startUser()).toBe('')

  sessionStorage.setItem('mindgap:session', a.id)
  expect(startUser()).toBe(a.id)

  // 主动切换用户后，即使只剩一个人也先显示选择页面
  sessionStorage.setItem('mindgap:session', '')
  setActiveUserForTest('')
  expect(startUser()).toBe('')
})

it('设了密码的唯一用户不会自动进入', async () => {
  await createUser({ name: '小王', tone: 'today', password: '1234' })
  expect(startUser()).toBe('')
})

it('删除用户只删他名下的数据', async () => {
  const a = await createUser({ name: '小王', tone: 'today' })
  const b = await createUser({ name: '小李', tone: 'notes' })
  localStorage.setItem('mindgap:u:' + a.id + ':notes', 'a')
  localStorage.setItem('mindgap:u:' + b.id + ':notes', 'b')
  removeUserRecord(a.id)
  expect(localStorage.getItem('mindgap:u:' + a.id + ':notes')).toBeNull()
  expect(localStorage.getItem('mindgap:u:' + b.id + ':notes')).toBe('b')
  expect(listUsers().map((u) => u.name)).toEqual(['小李'])
})

it('用过最早版本的浏览器：新用户接管自己的笔记，演示资料不会带过来', async () => {
  const demo = legacy as unknown as { notes: { id: string }[] }
  const mine = {
    id: 'mine',
    title: '我自己的笔记',
    content: '',
    tags: [],
    createdAt: 1,
    updatedAt: 1,
  }
  localStorage.setItem(
    'mindgap:notes',
    JSON.stringify({ version: 1, data: { notes: [...demo.notes, mine] } }),
  )
  const user = await createUser({ name: '老用户', tone: 'today' })
  setActiveUserForTest(user.id)
  const pinia = freshPinia()
  expect(useNotesStore(pinia).notes.map((n) => n.id)).toEqual(['mine'])
  disposePinia(pinia)
})
