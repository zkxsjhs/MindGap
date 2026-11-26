// 检查关键词按“且”匹配、筛选后的排序、空列表和越界页。
import { expect, it } from 'vitest'
import cases from '../../../../shared/test-cases.json'
import { queryList } from '../core/query'

const items = [
  { id: 'a', title: 'Algo', tags: ['数组', '线性表'], updatedAt: 3 },
  { id: 'b', title: '数组', tags: ['练习'], updatedAt: 1 },
  { id: 'c', title: 'Algo', tags: ['练习'], updatedAt: 2 },
]

it.each(cases.queryList)('查询 $keyword 第 $page 页', (row) => {
  const result = queryList(items, {
    keyword: row.keyword,
    fields: ['title', 'tags'],
    page: row.page,
    pageSize: 2,
  })
  expect(result.list.map((item) => item.id)).toEqual(row.ids)
  expect(result.total).toBe(row.total)
  expect(result.pageCount).toBe(row.pageCount)
})

it('支持数组标签筛选、时间倒序，保留原数组顺序', () => {
  const result = queryList(items, { filters: { tags: '练习' }, sortBy: 'updatedAt', order: 'desc' })
  expect(result.list.map((row) => row.id)).toEqual(['c', 'b'])
  expect(items.map((row) => row.id)).toEqual(['a', 'b', 'c'])
  expect(queryList([])).toEqual({ list: [], total: 0, page: 1, pageCount: 0 })
})
