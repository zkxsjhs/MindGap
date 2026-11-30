// 本机文本用量统计：核对空状态、分类计算和同源空间的容量提醒。
import { expect, it } from 'vitest'
import { summarizeStorage } from '../core/storageUsage'

it('没有快照时用量为零，也不显示提醒', () => {
  expect(summarizeStorage([])).toEqual({
    categories: new Map(),
    currentBytes: 0,
    originBytes: 0,
    nearLimit: false,
  })
})

it('只在当前用户的分类里统计其文本和恢复副本', () => {
  const result = summarizeStorage([
    { key: 'notes', value: '笔记', category: 'notes' },
    { key: 'notes:recovery', value: '备份', category: 'other' },
    { key: 'other-user', value: '他人' },
  ])
  expect(result.categories).toEqual(
    new Map([
      ['notes', 14],
      ['other', 32],
    ]),
  )
  expect(result.currentBytes).toBe(46)
  expect(result.originBytes).toBe(70)
})

it('达到常见配额的八成或超出配额时提示，包括同源的其他数据', () => {
  const threshold = 2 * 1024 * 1024
  expect(summarizeStorage([{ key: 'x', value: 'a'.repeat(threshold - 2) }]).nearLimit).toBe(false)
  expect(summarizeStorage([{ key: 'x', value: 'a'.repeat(threshold - 1) }]).nearLimit).toBe(true)
  expect(summarizeStorage([{ key: 'x', value: 'a'.repeat(3 * 1024 * 1024) }]).nearLimit).toBe(true)
})
