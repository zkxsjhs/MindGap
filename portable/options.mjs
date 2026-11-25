// 便携版使用固定本机端口，以便重复打开时仍可访问同一套本地学习数据。
import path from 'node:path'
import { fileURLToPath } from 'node:url'
export const root = fileURLToPath(new URL('../', import.meta.url))
export const web = path.join(root, 'web-project')
export const autoOpen = process.env.STUDYDOCK_NO_OPEN !== '1'
export function portFor(defaultPort) {
  const value = process.env.STUDYDOCK_PORT ?? String(defaultPort)
  const port = Number(value)
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error('STUDYDOCK_PORT 需要填写 1 到 65535 的整数。')
  }
  return port
}
