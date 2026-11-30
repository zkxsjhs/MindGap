// @vitest-environment jsdom
// 产品改名：旧名字下保存的数据在第一次打开时搬到现在的名字下，别的网页存的东西不动。
import { afterEach, beforeEach, expect, it } from 'vitest'
import { findLegacyPrefix, moveLegacyData, moveLegacyKeys } from '../services/legacyNames'
import { listUsers, setActiveUserForTest, startUser, userStorageKey } from '../services/users'

const snapshot = (data: unknown) => JSON.stringify({ version: 2, data })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  setActiveUserForTest('')
})
afterEach(() => setActiveUserForTest(''))

it('按内容认出改名前的前缀，不认别的网页存的同名键', () => {
  expect(findLegacyPrefix()).toBe('')
  localStorage.setItem('other:settings', '"dark"')
  localStorage.setItem('mindgap:notes', snapshot({ notes: [] }))
  expect(findLegacyPrefix()).toBe('')
  localStorage.setItem('olddesk:notes', snapshot({ notes: [] }))
  localStorage.setItem('olddesk:u:u1:schedule', snapshot({ courses: [] }))
  localStorage.setItem('olddesk:note-mode', 'split')
  expect(findLegacyPrefix()).toBe('olddesk')
})

it('用户名单、各人的数据和当前标签页的用户都搬过来，进入时还是原来那个人', async () => {
  const user = { id: 'u1', name: '小王', tone: 'notes', createdAt: 1, lastActiveAt: 1 }
  localStorage.setItem(
    'olddesk:users',
    JSON.stringify({ version: 1, data: { users: [user], lastUserId: 'u1' } }),
  )
  localStorage.setItem('olddesk:u:u1:notes', snapshot({ notes: [{ id: 'n1' }] }))
  localStorage.setItem('olddesk:u:u1:note-mode', 'split')
  localStorage.setItem('other:keep', 'x')
  sessionStorage.setItem('olddesk:session', 'u1')

  await moveLegacyData()

  expect([...Array(localStorage.length).keys()].map((i) => localStorage.key(i)).sort()).toEqual([
    'mindgap:u:u1:note-mode',
    'mindgap:u:u1:notes',
    'mindgap:users',
    'other:keep',
  ])
  expect(listUsers().map((u) => u.name)).toEqual(['小王'])
  expect(startUser()).toBe('u1')
  expect(JSON.parse(localStorage.getItem(userStorageKey('notes'))!).data.notes).toEqual([
    { id: 'n1' },
  ])
  expect(sessionStorage.getItem('olddesk:session')).toBeNull()
})

it('引入多用户之前的旧数据搬过来后仍算未分用户，由第一个新建的用户接管', () => {
  localStorage.setItem('olddesk:schedule', snapshot({ courses: [{ id: 'c1' }] }))
  moveLegacyKeys('olddesk')
  expect(localStorage.getItem('olddesk:schedule')).toBeNull()
  expect(JSON.parse(localStorage.getItem('mindgap:schedule')!).data.courses).toHaveLength(1)
})

it('新名字下已有的数据不会被旧数据覆盖', () => {
  localStorage.setItem('mindgap:settings', snapshot({ theme: 'dark' }))
  localStorage.setItem('olddesk:settings', snapshot({ theme: 'light' }))
  moveLegacyKeys('olddesk')
  expect(JSON.parse(localStorage.getItem('mindgap:settings')!).data.theme).toBe('dark')
  expect(localStorage.getItem('olddesk:settings')).not.toBeNull()
})
