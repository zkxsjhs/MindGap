// 最近访问的画布排在末尾，淘汰时立即清空像素内存。
export class Lru<K, V> {
  private readonly entries = new Map<K, V>()

  constructor(
    private readonly limit: number,
    private readonly release: (value: V) => void,
  ) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key)
    if (value !== undefined) {
      this.entries.delete(key)
      this.entries.set(key, value)
    }
    return value
  }

  set(key: K, value: V): void {
    const old = this.entries.get(key)
    if (old !== undefined && old !== value) this.release(old)
    this.entries.delete(key)
    this.entries.set(key, value)
    if (this.entries.size > this.limit) {
      const first = this.entries.keys().next()
      if (!first.done) {
        this.release(this.entries.get(first.value)!)
        this.entries.delete(first.value)
      }
    }
  }

  clear(): void {
    this.entries.forEach(this.release)
    this.entries.clear()
  }
}
