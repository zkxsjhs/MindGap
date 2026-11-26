// 规范化模型服务地址：只接受 HTTPS，或本机的 HTTP 服务（例如 Ollama、LM Studio）。
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export function isLocalUrl(value: string) {
  try {
    return LOCAL_HOSTS.has(new URL(value).hostname)
  } catch {
    return false
  }
}

export function endpoint(value: string) {
  try {
    const url = new URL(value.trim())
    const local = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)
    if ((url.protocol !== 'https:' && !local) || url.username || url.password) return ''
    if (url.search || url.hash) return ''
    return (url.origin + url.pathname).replace(/\/+$/, '')
  } catch {
    return ''
  }
}

// 常见误填：把完整的 /chat/completions 地址填进 Base URL。
export function normalizeBaseUrl(value: string) {
  return value
    .trim()
    .replace(/\/chat\/completions\/?$/, '')
    .replace(/\/+$/, '')
}
