// 通过系统选择器保存，分块传递二进制，避免在 ArkWeb 接口中一次性复制整份备份。
type Transfer = {
  complete: () => void
  fail: (error: Error) => void
  read?: () => Promise<void>
}
const requests = new Map<number, Transfer>()
let sequence = 0

window.deskReply = (id, state) => {
  const req = requests.get(id)
  if (!req) return
  if (state === 'more' && req.read) {
    void req.read().catch(() => {
      requests.delete(id)
      window.MindGapHost?.cancel(id)
      req.fail(new Error('读取待导出内容失败'))
    })
    return
  }
  requests.delete(id)
  if (state === 'done') req.complete()
  else
    req.fail(state === 'cancel' ? new DOMException('已取消保存', 'AbortError') : new Error(state))
}

export async function copyText(text: string) {
  const host = window.MindGapHost
  if (!host) return navigator.clipboard.writeText(text)
  const id = ++sequence
  return new Promise<void>((complete, fail) => {
    requests.set(id, { complete, fail })
    try {
      host.copy(id, text)
    } catch (error) {
      requests.delete(id)
      throw error
    }
  })
}

export async function downloadBlob(blob: Blob, name: string) {
  const host = window.MindGapHost
  if (!host) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    return
  }
  const id = ++sequence
  let offset = 0
  async function read() {
    const bytes = new Uint8Array(await blob.slice(offset, offset + 96 * 1024).arrayBuffer())
    let raw = ''
    for (let i = 0; i < bytes.length; i += 8192) {
      raw += String.fromCharCode(...bytes.subarray(i, i + 8192))
    }
    offset += bytes.length
    host!.append(id, btoa(raw))
  }
  return new Promise<void>((complete, fail) => {
    requests.set(id, { complete, fail, read })
    try {
      host.save(id, name, blob.size)
    } catch (error) {
      requests.delete(id)
      throw error
    }
  })
}

export function downloadText(text: string, name: string, type = 'text/plain;charset=utf-8') {
  return downloadBlob(new Blob([text], { type }), name)
}
