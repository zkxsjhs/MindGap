// IndexedDB 保存用户导入的二进制文件；内置样本使用 Vite 解析的相对资源 URL。
import { openDB, type DBSchema } from 'idb'
interface FilesDB extends DBSchema {
  files: { key: string; value: Blob }
}
const samples: Record<string, string> = {
  'demo-pdf': import.meta.env.BASE_URL + 'file/structures',
  'demo-pptx': import.meta.env.BASE_URL + 'file/networks',
}
function database() {
  return openDB<FilesDB>('studydock-files', 1, {
    upgrade(db) {
      db.createObjectStore('files')
    },
  })
}
export async function readFile(id: string): Promise<Blob | string> {
  if (samples[id]) return samples[id]
  const db = await database()
  try {
    const blob = await db.get('files', id)
    if (!blob) throw new Error('课件内容已丢失，请在课件库重新导入原文件。')
    return blob
  } finally {
    db.close()
  }
}
export async function writeFile(id: string, file: File) {
  const estimate = await navigator.storage?.estimate?.()
  if (estimate?.quota !== undefined && estimate.quota - (estimate.usage ?? 0) < file.size)
    throw new Error('本机可用空间不足，无法保存这份课件。')
  const db = await database()
  try {
    await db.put('files', file, id)
  } finally {
    db.close()
  }
}
export async function removeFile(id: string) {
  if (samples[id]) return
  const db = await database()
  try {
    await db.delete('files', id)
  } finally {
    db.close()
  }
}
