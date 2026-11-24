// ArkTS 用有类型的字段读取函数筛选、排序；页面无需动态访问对象属性。
export interface QueryOptions<T> {
  fields: (row: T) => string[]
  keyword?: string
  filters?: (row: T) => boolean
  sortBy?: (row: T) => string | number
  order?: string
  page?: number
  pageSize?: number
}

export interface QueryResult<T> { list: T[]; total: number; page: number; pageCount: number }

function compare(left: string | number, right: string | number): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right
  const options: Intl.CollatorOptions = { numeric: true }
  return String(left).localeCompare(String(right), 'zh-CN', options)
}

export function queryList<T>(items: T[], opts: QueryOptions<T>): QueryResult<T> {
  const keywords = (opts.keyword ?? '').trim().toLocaleLowerCase().split(new RegExp('\\s+'))
  const filtered = items.filter((row: T) => {
    if (opts.filters && !opts.filters(row)) return false
    const text = opts.fields(row).join(' ').toLocaleLowerCase()
    return keywords.every((keyword: string) => text.includes(keyword))
  })
  const field = opts.sortBy
  if (field) {
    const direction = opts.order === 'desc' ? -1 : 1
    filtered.sort((a: T, b: T) => direction * compare(field(a), field(b)))
  }
  const requestedSize = opts.pageSize ?? 10
  const size = Number.isFinite(requestedSize) ? Math.max(1, Math.floor(requestedSize)) : 10
  const pageCount = Math.ceil(filtered.length / size)
  const requestedPage = opts.page ?? 1
  const requested = Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1
  const page = Math.max(1, Math.min(pageCount, requested))
  return { list: filtered.slice((page - 1) * size, page * size), total: filtered.length,
    page: page, pageCount: pageCount }
}
