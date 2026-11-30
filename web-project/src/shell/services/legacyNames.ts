// 产品改名以前，本机数据存在旧名字开头的键下（<旧名>:notes、<旧名>:users、<旧名>:u:<用户 id>:notes 等），
// 课件在 <旧名>-files、<旧名>-files-<用户 id> 数据库里。第一次打开改名后的版本时，把它们搬到现在的名字下，
// 之前记的东西照常可见。旧名字不写死在代码里，而是按内容认出来：键名后半段是本应用保存的仓库，值是 { version, data } 快照。
import { moveFiles } from '../../courseware/services/fileStore'

const CURRENT = 'mindgap'
/** 会保存到本机的仓库（Pinia store 的 id），加上用户名单 */
const SAVED = ['schedule', 'timer', 'files', 'notes', 'snippets', 'ai', 'settings', 'users']
const KEY = /^([a-z][a-z0-9_-]*):(?:u:[^:]+:)?([a-z]+)$/

function isSnapshot(raw: string | null) {
  try {
    const value = JSON.parse(raw ?? '') as { version?: unknown; data?: unknown } | null
    return (
      typeof value?.version === 'number' && typeof value.data === 'object' && value.data !== null
    )
  } catch {
    return false
  }
}

/** 改名前用的前缀：现在的名字以外、按本应用格式存数据最多的那个；没有就返回空 */
export function findLegacyPrefix() {
  const hits = new Map<string, number>()
  for (let i = 0; i < localStorage.length; i++) {
    const match = KEY.exec(localStorage.key(i) ?? '')
    if (!match || match[1] === CURRENT || !SAVED.includes(match[2]!)) continue
    const prefix = match[1]!
    if (isSnapshot(localStorage.getItem(match[0]))) hits.set(prefix, (hits.get(prefix) ?? 0) + 1)
  }
  let best = ''
  for (const [prefix, count] of hits) if (count > (hits.get(best) ?? 0)) best = prefix
  return best
}

/** 把旧前缀下的键搬到现在的名字下。新名字下已有同名的键时不覆盖，旧键留着不动 */
export function moveLegacyKeys(old: string) {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(old + ':')) keys.push(key)
  }
  for (const key of keys) {
    const target = CURRENT + key.slice(old.length)
    const value = localStorage.getItem(key)
    if (value === null || localStorage.getItem(target) !== null) continue
    try {
      localStorage.setItem(target, value)
      localStorage.removeItem(key)
    } catch {
      /* 存储空间不足时这一项留在原处，下次打开再搬 */
    }
  }
  try {
    const session = sessionStorage.getItem(old + ':session')
    if (session !== null && sessionStorage.getItem(CURRENT + ':session') === null)
      sessionStorage.setItem(CURRENT + ':session', session)
    sessionStorage.removeItem(old + ':session')
  } catch {
    /* 拿不到 sessionStorage 时下次打开重新选用户 */
  }
}

/** 旧前缀下可能有的课件数据库：未分用户的一个，加上旧名单里每个用户各一个 */
async function legacyDatabases(old: string) {
  const names = new Set([old + '-files'])
  try {
    const raw = localStorage.getItem(old + ':users')
    const users = (JSON.parse(raw ?? 'null') as { data?: { users?: { id?: unknown }[] } } | null)
      ?.data?.users
    for (const user of Array.isArray(users) ? users : [])
      if (typeof user?.id === 'string') names.add(old + '-files-' + user.id)
  } catch {
    /* 名单损坏时只搬未分用户的课件 */
  }
  try {
    for (const db of (await indexedDB.databases?.()) ?? [])
      if (db.name?.startsWith(old + '-files')) names.add(db.name)
  } catch {
    /* 有的浏览器不能列出数据库，用上面的名字 */
  }
  return [...names]
}

/** 打开页面时先运行：有改名前的数据就搬过来。先搬课件再搬键，中途关掉页面下次还能接着搬 */
export async function moveLegacyData() {
  const old = findLegacyPrefix()
  if (!old) return
  if (typeof indexedDB !== 'undefined') {
    for (const name of await legacyDatabases(old))
      await moveFiles(name, CURRENT + name.slice(old.length)).catch(() => undefined)
  }
  moveLegacyKeys(old)
}
