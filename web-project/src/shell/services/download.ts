// 触发浏览器下载，稍后释放对象地址。
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function downloadText(text: string, name: string, type = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([text], { type }), name)
}
