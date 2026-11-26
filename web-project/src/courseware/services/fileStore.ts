// IndexedDB 保存用户导入的课件二进制内容和封面缩略图。课件元数据在 Pinia 中。
import { openDB, type DBSchema } from 'idb'

interface FilesDB extends DBSchema {
  files: { key: string; value: Blob }
  thumbs: { key: string; value: Blob }
}

function database() {
  return openDB<FilesDB>('studydock-files', 2, {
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

export async function clearFiles() {
  await use(async (db) => {
    await db.clear('files')
    await db.clear('thumbs')
  })
}
