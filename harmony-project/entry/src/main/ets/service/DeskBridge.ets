// 向本机书桌提供有限的系统操作。导出只写入用户通过保存对话框选择的文件。
import { common } from '@kit.AbilityKit'
import { util } from '@kit.ArkTS'
import { fileIo as fs, picker } from '@kit.CoreFileKit'
import { pasteboard } from '@kit.BasicServicesKit'
import { WidgetService } from './WidgetService'

interface ExportTask {
  id: number
  size: number
  bytes: number
  file?: fs.File
  writing: boolean
}

export class DeskBridge {
  context?: common.UIAbilityContext
  onReady: () => void = () => {}
  onTheme: (dark: boolean) => void = () => {}
  respond: (id: number, state: string) => void = () => {}
  private pending?: ExportTask

  ready(): void { this.onReady() }

  theme(dark: boolean): void { this.onTheme(dark === true) }

  leave(): void {
    this.context?.moveAbilityToBackground().catch(() => console.warn('未能返回桌面'))
  }

  widget(payload: string): void {
    if (this.context && typeof payload === 'string' && payload.length < 8192) {
      WidgetService.publish(this.context, payload).catch(() => console.warn('未能同步专注卡片'))
    }
  }

  copy(id: number, text: string): void {
    try {
      const data = pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, text)
      pasteboard.getSystemPasteboard().setData(data).then(() => this.respond(id, 'done'))
        .catch(() => this.respond(id, '复制失败'))
    } catch { this.respond(id, '复制失败') }
  }

  save(id: number, name: string, size: number): void {
    if (this.pending) { this.respond(id, '请先完成上一次保存'); return }
    if (!this.context || !Number.isInteger(id) || !Number.isSafeInteger(size) || size < 0 ||
      typeof name !== 'string' || !/\.(json|txt|md|ics|png|csv|c|cpp|py|java|js|ts|ets|go|rs|cs|kt|sql|html|css|sh)$/i.test(name)) {
      this.respond(id, '文件类型或大小无效')
      return
    }
    const task: ExportTask = { id: id, size: size, bytes: 0, writing: false }
    this.pending = task
    this.choose(this.context, task, name.replace(/[\\/:*?"<>|]/g, '_')).catch(() => {
      this.finish(task, '未能保存文件')
    })
  }

  private async choose(context: common.UIAbilityContext, task: ExportTask, name: string): Promise<void> {
    const options = new picker.DocumentSaveOptions()
    options.newFileNames = [name]
    const uris = await new picker.DocumentViewPicker(context).save(options)
    if (this.pending !== task) return
    if (!uris.length) { this.finish(task, 'cancel'); return }
    const file = await fs.open(uris[0], fs.OpenMode.WRITE_ONLY | fs.OpenMode.TRUNC)
    if (this.pending !== task) { fs.closeSync(file); return }
    task.file = file
    if (task.size === 0) this.finish(task, 'done')
    else this.respond(task.id, 'more')
  }

  append(id: number, content: string): void {
    const task = this.pending
    if (!task || task.id !== id || !task.file || task.writing) return
    task.writing = true
    this.write(task, task.file, content).catch(() => this.finish(task, '文件写入失败，请检查可用空间'))
  }

  private async write(task: ExportTask, file: fs.File, content: string): Promise<void> {
    if (content.length > 131072 || !content.length) throw new Error('无效的数据块')
    const bytes = new util.Base64Helper().decodeSync(content)
    if (task.bytes + bytes.length > task.size) throw new Error('超出预期长度')
    const count = await fs.write(file.fd, bytes.buffer as ArrayBuffer, { length: bytes.length })
    if (this.pending !== task) return
    if (count !== bytes.length) throw new Error('未完整写入')
    task.bytes += count
    task.writing = false
    if (task.bytes === task.size) this.finish(task, 'done')
    else this.respond(task.id, 'more')
  }

  private finish(task: ExportTask, status: string): void {
    if (task !== this.pending) return
    this.pending = undefined
    if (task.file) {
      try { fs.closeSync(task.file) } catch { status = '文件保存未完成' }
    }
    this.respond(task.id, status)
  }

  cancel(id: number): void {
    if (this.pending && this.pending.id === id) this.finish(this.pending, 'cancel')
  }

  reset(): void {
    if (this.pending) this.finish(this.pending, 'cancel')
  }
}

export async function selectFiles(context: common.UIAbilityContext, selector: FileSelectorParam,
  result: FileSelectorResult): Promise<void> {
  const options = new picker.DocumentSelectOptions()
  options.maxSelectNumber = selector.getMode() === FileSelectorMode.FileOpenMultipleMode ? 20 : 1
  const types = selector.getAcceptType().join(',').toLowerCase()
  if (types.includes('pdf') || types.includes('pptx')) options.fileSuffixFilters = ['.pdf', '.pptx']
  else if (types.includes('json') && !types.includes('.ts') && !types.includes('.txt') && !types.includes('javascript') && !types.includes('text/plain')) options.fileSuffixFilters = ['.json']
  let files: string[] = []
  try { files = await new picker.DocumentViewPicker(context).select(options) }
  catch { console.warn('文件选择已取消') }
  result.handleFileList(files)
}
