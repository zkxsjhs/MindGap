// 两端选定同一服务地址后才允许开发代理附带用户密钥。
export function endpoint(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
      return ''
    return (url.origin + url.pathname).replace(/\/+$/, '')
  } catch {
    return ''
  }
}
export function proxyError(base: string, target: string) {
  if (!target) return '开发代理尚未配置，请填写 AI_PROXY_TARGET 并重启开发服务。'
  return endpoint(base) === endpoint(target)
    ? ''
    : '代理目标与 Base URL 不一致，请核对服务和配置后再发送。'
}
