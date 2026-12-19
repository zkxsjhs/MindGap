// formatSize 纯函数的单元测试：KB 与 MB 的显示规则。
import { describe, expect, it } from 'vitest'
import { formatSize } from '../core/format'

describe('formatSize', () => {
  it('不足 1 MB 的文件按 KB 显示且至少为 1 KB', () => {
    expect(formatSize(0)).toBe('1 KB')
    expect(formatSize(512)).toBe('1 KB')
    expect(formatSize(2048)).toBe('2 KB')
    expect(formatSize(1048575)).toBe('1024 KB')
  })
  it('达到 1 MB 后按 MB 保留一位小数', () => {
    expect(formatSize(1048576)).toBe('1.0 MB')
    expect(formatSize(2.5 * 1048576)).toBe('2.5 MB')
  })
})
