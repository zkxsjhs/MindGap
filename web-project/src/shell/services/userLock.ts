// 用户密码：只保存 PBKDF2-SHA256 摘要和随机盐，不保存明文。
// 密码只用来挡住选择用户页面的入口，数据本身没有加密。浏览器只在 https 或本机地址下提供 crypto.subtle。
export interface UserLock {
  salt: string
  hash: string
  iterations: number
}

const ITERATIONS = 150_000

function toBase64(bytes: Uint8Array) {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

function fromBase64(text: string) {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
}

/** 浏览器能否计算密码摘要（需要 https 或本机地址） */
export function passwordSupported() {
  return typeof crypto !== 'undefined' && !!crypto.subtle
}

async function digest(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256,
  )
  return toBase64(new Uint8Array(bits))
}

export async function makeLock(password: string): Promise<UserLock> {
  if (!passwordSupported())
    throw new Error('当前地址不支持设置密码，请用本机地址或 https 打开 MindGap。')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return {
    salt: toBase64(salt),
    hash: await digest(password, salt, ITERATIONS),
    iterations: ITERATIONS,
  }
}

/** 没设密码的用户总是通过 */
export async function checkPassword(user: { lock?: UserLock }, password: string) {
  if (!user.lock) return true
  if (!passwordSupported()) return false
  const hash = await digest(password, fromBase64(user.lock.salt), user.lock.iterations)
  return hash === user.lock.hash
}
