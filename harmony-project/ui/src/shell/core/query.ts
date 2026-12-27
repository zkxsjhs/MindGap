// 多个列表共用同一套筛选、排序和分页规则，操作不改变传入的原始数组。
type FilterValue = string | number | boolean

export interface QueryOptions<T> {
  keyword?: string
  fields?: (keyof T)[]
  filters?: Partial<Record<keyof T, FilterValue>>
  sortBy?: keyof T
  order?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

export interface QueryResult<T> {
  list: T[]
  total: number
  page: number
  pageCount: number
}

function matchesFilters<T>(item: T, filters: QueryOptions<T>['filters']): boolean {
  if (!filters) return true
  return (Object.keys(filters) as (keyof T)[]).every((key) => {
    const expected = filters[key]
    if (expected === '' || expected === undefined) return true
    const actual = item[key]
    return Array.isArray(actual) ? actual.includes(expected) : actual === expected
  })
}

function compareValues(left: unknown, right: unknown): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN', { numeric: true })
}

export function queryList<T extends object>(
  items: readonly T[],
  opts: QueryOptions<T> = {},
): QueryResult<T> {
  const keywords = (opts.keyword ?? '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const result = items.filter((item) => {
    if (!matchesFilters(item, opts.filters)) return false
    const fields = opts.fields ?? (Object.keys(item) as (keyof T)[])
    const text = fields
      .map((key) => String(item[key] ?? ''))
      .join(' ')
      .toLocaleLowerCase()
    return keywords.every((word) => text.includes(word))
  })
  const key = opts.sortBy
  if (key !== undefined) {
    const direction = opts.order === 'desc' ? -1 : 1
    result.sort((a, b) => direction * compareValues(a[key], b[key]))
  }
  const size = Number.isFinite(opts.pageSize) ? Math.max(1, Math.floor(opts.pageSize!)) : 10
  const requested = Number.isFinite(opts.page) ? Math.floor(opts.page!) : 1
  const pageCount = Math.ceil(result.length / size)
  const page = Math.max(1, Math.min(pageCount, requested))
  return {
    list: result.slice((page - 1) * size, page * size),
    total: result.length,
    page,
    pageCount,
  }
}
