// IndexedDB 保存用户导入的课件二进制内容和封面缩略图。课件元数据在 Pinia 中。
// 每个本机用户有自己的数据库（名字见 userFilesDbName），互相看不到对方的课件。
import { openDB, type DBSchema } from 'idb'
import { userFilesDbName } from '../../shell/services/users'

interface FilesDB extends DBSchema {
  files: { key: string; value: Blob }
  thumbs: { key: string; value: Blob }
}

function database(name = userFilesDbName()) {
  return openDB<FilesDB>(name, 2, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) db.createObjectStore('files')
      if (oldVersion < 2) db.createObjectStore('thumbs')
    },
  })
}

async function use<T>(run: (db: Awaited<ReturnType<typeof database>>) => Promise<T>): Promise<T> {
  const db = await database()
  try {
    return await run(db)
  } finally {
    db.close()
  }
}

export async function readFile(id: string): Promise<Blob> {
  const blob = await use((db) => db.get('files', id))
  if (!blob) throw new Error('课件内容已丢失，请在课件库删除后重新导入原文件。')
  return blob
}

export async function writeFile(id: string, file: Blob) {
  const estimate = await navigator.storage?.estimate?.()
  if (estimate?.quota !== undefined && estimate.quota - (estimate.usage ?? 0) < file.size)
    throw new Error('本机可用空间不足，无法保存这份课件。')
  await use((db) => db.put('files', file, id))
}

export async function removeFile(id: string) {
  await use(async (db) => {
    await db.delete('files', id)
    await db.delete('thumbs', id)
  })
}

export async function readThumb(id: string): Promise<Blob | undefined> {
  return use((db) => db.get('thumbs', id))
}

export async function writeThumb(id: string, blob: Blob) {
  await use((db) => db.put('thumbs', blob, id))
}

export async function storageUsage(): Promise<{ usage: number; quota: number } | undefined> {
  const estimate = await navigator.storage?.estimate?.()
  if (!estimate) return undefined
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
}

// 恢复时把原件和旧封面放进同一个事务，空间不足时整批撤回。
export async function restoreFiles(files: Map<string, Blob>) {
  if (!files.size) return
  await use(async (db) => {
    const tx = db.transaction(['files', 'thumbs'], 'readwrite')
    const writes = []
    for (const [id, file] of files) {
      writes.push(tx.objectStore('files').put(file, id), tx.objectStore('thumbs').delete(id))
    }
    await Promise.all([...writes, tx.done])
  })
}

export async function clearFiles() {
  await use(async (db) => {
    const tx = db.transaction(['files', 'thumbs'], 'readwrite')
    await Promise.all([tx.objectStore('files').clear(), tx.objectStore('thumbs').clear(), tx.done])
  })
}

/** 打开已存在的数据库；不存在时不创建，返回 null */
function openExisting(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const request = indexedDB.open(name)
    request.onupgradeneeded = () => request.transaction?.abort()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
  })
}

function readAll(db: IDBDatabase, store: string): Promise<[IDBValidKey, Blob][]> {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(store)) return resolve([])
    const entries: [IDBValidKey, Blob][] = []
    const request = db.transaction(store).objectStore(store).openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return resolve(entries)
      entries.push([cursor.key, cursor.value as Blob])
      cursor.continue()
    }
    request.onerror = () => reject(request.error)
  })
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(name)
    request.onsuccess = request.onerror = request.onblocked = () => resolve()
  })
}

/** 把一个课件数据库的内容全部搬进另一个，搬完删除原来的；原来的不存在时什么也不做 */
export async function moveFiles(from: string, to: string) {
  const old = await openExisting(from)
  if (!old) return
  try {
    const files = await readAll(old, 'files')
    const thumbs = await readAll(old, 'thumbs')
    const db = await database(to)
    try {
      for (const [key, blob] of files) await db.put('files', blob, String(key))
      for (const [key, blob] of thumbs) await db.put('thumbs', blob, String(key))
    } finally {
      db.close()
    }
  } finally {
    old.close()
  }
  await deleteDatabase(from)
}

/** 把还没归属任何用户的课件搬进当前用户的课件库 */
export function adoptUnassignedFiles() {
  return moveFiles(userFilesDbName(''), userFilesDbName())
}

/** 删除某个用户的整个课件数据库 */
export function removeUserFiles(userId: string) {
  return deleteDatabase(userFilesDbName(userId))
}
