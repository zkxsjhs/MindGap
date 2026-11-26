// 课件封面：第一次显示时渲染第 1 页并缓存到 IndexedDB，之后直接读取。一次只渲染一份，避免卡顿。
import { readFile, readThumb, writeThumb } from './fileStore'
import type { StudyFile } from '../../shell/types/models'

const urls = new Map<string, string>()
const pending = new Map<string, Promise<string | undefined>>()
let chain: Promise<unknown> = Promise.resolve()

function toBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
}

async function render(file: StudyFile, onPages: (count: number) => void): Promise<Blob | null> {
  const blob = await readFile(file.id)
  if (file.type === 'pdf') {
    const { PdfEngine } = await import('../reader-core/pdfEngine')
    const engine = new PdfEngine()
    try {
      await engine.open(blob)
      onPages(engine.pageCount)
      const host = document.createElement('div')
      host.dataset.width = '360'
      await engine.renderPage(1, host, 1)
      const canvas = host.querySelector('canvas')
      return canvas ? await toBlob(canvas) : null
    } finally {
      await engine.destroy()
    }
  }
  const { PptxEngine } = await import('../reader-core/pptxEngine')
  const engine = new PptxEngine()
  try {
    await engine.open(blob)
    onPages(engine.pageCount)
    const canvas = document.createElement('canvas')
    await engine.renderThumbnail(1, canvas)
    return await toBlob(canvas)
  } finally {
    await engine.destroy()
  }
}

export function coverUrl(
  file: StudyFile,
  onPages: (count: number) => void = () => {},
): Promise<string | undefined> {
  const cached = urls.get(file.id)
  if (cached) return Promise.resolve(cached)
  const running = pending.get(file.id)
  if (running) return running
  const task = (async () => {
    let thumb = await readThumb(file.id).catch(() => undefined)
    if (!thumb) {
      const job = chain.then(() => render(file, onPages))
      chain = job.catch(() => undefined)
      thumb = (await job.catch(() => null)) ?? undefined
      if (thumb) await writeThumb(file.id, thumb).catch(() => undefined)
    }
    if (!thumb) return undefined
    const url = URL.createObjectURL(thumb)
    urls.set(file.id, url)
    return url
  })()
  pending.set(file.id, task)
  void task.finally(() => pending.delete(file.id))
  return task
}

export function forgetCover(id: string) {
  const url = urls.get(id)
  if (url) URL.revokeObjectURL(url)
  urls.delete(id)
}
