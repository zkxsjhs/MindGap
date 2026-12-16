// 串行执行同一存储的异步写入，单次失败不会阻塞后续操作。
export class SerialQueue {
  private pending: Promise<void> = Promise.resolve()

  run(operation: () => Promise<void>): Promise<void> {
    const next = this.pending.then(operation)
    this.pending = next.catch(() => { console.warn('存储操作未完成，后续操作仍可重试') })
    return next
  }
}
