// 用户授权后将课件复制进沙箱。preferences 按文件 ID 保存元数据，文件名不参与路径拼接。
import { common } from '@kit.AbilityKit'
import { preferences } from '@kit.ArkData'
import { util } from '@kit.ArkTS'
import { fileIo as fs, fileUri, picker } from '@kit.CoreFileKit'
import { validateStudyFile } from '../core/NativeSnapshot'
import { SerialQueue } from './SerialQueue'
import { StudyFile, StudySeed } from '../model/Models'

const LOCAL_ID = /^u-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function validFile(file: StudyFile): boolean {
  try { validateStudyFile(file); return true }
  catch { return false }
}

function metadata(context: common.UIAbilityContext): preferences.Preferences {
  const options: preferences.Options = { name: 'mindgap_reader' }
  return preferences.getPreferencesSync(context, options)
}

function readSaved(context: common.UIAbilityContext, id: string): StudyFile | undefined {
  const saved = metadata(context).getSync(id, '')
  if (typeof saved !== 'string' || saved.length === 0) return undefined
  const file = JSON.parse(saved) as StudyFile
  if (!validFile(file) || file.id !== id) throw new Error('课件元数据损坏，请检查本机存储')
  return file
}

function sandboxFile(context: common.UIAbilityContext, file: StudyFile): string {
  if (!LOCAL_ID.test(file.id) || (file.type !== 'pdf' && file.type !== 'pptx')) {
    throw new Error('无效的本机课件标识')
  }
  return context.filesDir + '/files/' + file.id + '.' + file.type
}

export class FileService {
  private static metadataWrites: SerialQueue = new SerialQueue()

  static remove(context: common.UIAbilityContext, file: StudyFile): Promise<void> {
    return FileService.metadataWrites.run(() => FileService.removeNow(context, file))
  }

  private static async removeNow(context: common.UIAbilityContext, file: StudyFile): Promise<void> {
    const path = sandboxFile(context, file)
    if (fs.accessSync(path)) await fs.unlink(path)
    const store = metadata(context)
    store.deleteSync(file.id)
    await store.flush()
  }

  static async list(context: common.UIAbilityContext): Promise<StudyFile[]> {
    const bytes = await context.resourceManager.getRawFileContent('seed.json')
    const seed = JSON.parse(util.TextDecoder.create('utf-8').decodeToString(bytes)) as StudySeed
    if (!seed || !Array.isArray(seed.files)) throw new Error('初始数据缺少 files 数组')
    const files: StudyFile[] = []
    for (const sample of seed.files) {
      if (!validFile(sample)) throw new Error('初始课件元数据无效')
      files.push(readSaved(context, sample.id) ?? sample)
    }
    const folder = context.filesDir + '/files'
    if (fs.accessSync(folder)) {
      const names = await fs.listFile(folder)
      for (const name of names) {
        const id = name.split('.')[0]
        if (!LOCAL_ID.test(id)) continue
        const file = readSaved(context, id)
        if (file && name === id + '.' + file.type) files.push(file)
      }
    }
    return files.sort((a: StudyFile, b: StudyFile) => b.lastOpenedAt - a.lastOpenedAt)
  }

  static async save(context: common.UIAbilityContext, file: StudyFile): Promise<void> {
    if (!validFile(file)) throw new Error('课件元数据无效')
    const saved = JSON.parse(JSON.stringify(file)) as StudyFile
    return FileService.metadataWrites.run(() => FileService.saveNow(context, saved))
  }

  private static async saveNow(context: common.UIAbilityContext, file: StudyFile): Promise<void> {
    const store = metadata(context)
    const previous = store.getSync(file.id, '')
    store.putSync(file.id, JSON.stringify(file))
    try { await store.flush() }
    catch {
      if (typeof previous === 'string' && previous.length) store.putSync(file.id, previous)
      else store.deleteSync(file.id)
      throw new Error('阅读位置未能保存，请检查可用存储空间后重试')
    }
  }

  static async pick(context: common.UIAbilityContext): Promise<StudyFile | undefined> {
    const options = new picker.DocumentSelectOptions()
    options.maxSelectNumber = 1
    options.fileSuffixFilters = ['.pdf', '.pptx']
    const uris = await new picker.DocumentViewPicker(context).select(options)
    if (uris.length === 0) return undefined
    const uri = uris[0]
    const name = new fileUri.FileUri(uri).name
    const type = name.substring(name.lastIndexOf('.') + 1).toLowerCase()
    if (type !== 'pdf' && type !== 'pptx') throw new Error('请选择 PDF 或 PPTX 课件')
    const folder = context.filesDir + '/files'
    if (!fs.accessSync(folder)) fs.mkdirSync(folder, true)
    const input = await fs.open(uri, fs.OpenMode.READ_ONLY)
    try {
      const size = (await fs.stat(input.fd)).size
      if (size <= 0) throw new Error('所选课件为空文件')
      const now = Date.now()
      const file: StudyFile = { id: 'u-' + util.generateRandomUUID(), name: name, type: type,
        size: size, pageCount: 0, lastPage: 1, lastOpenedAt: now, createdAt: now }
      await FileService.copyAndSave(context, input.fd, file)
      return file
    } finally {
      await fs.close(input)
    }
  }

  private static async copyAndSave(context: common.UIAbilityContext, fd: number, file: StudyFile): Promise<void> {
    const destination = sandboxFile(context, file)
    try {
      await fs.copyFile(fd, destination)
      await FileService.save(context, file)
    } catch (error) {
      // 只回收本次导入生成的唯一目标，不影响用户在系统选择器中选中的原件。
      if (fs.accessSync(destination)) await fs.unlink(destination)
      throw new Error('导入课件失败：' + (error as Error).message)
    }
  }

  static setContent(context: common.UIAbilityContext, file: StudyFile, response: WebResourceResponse): void {
    const handle = fs.openSync(sandboxFile(context, file), fs.OpenMode.READ_ONLY)
    try {
      // ArkWeb 接管成功设置的 FD。提前 close 会让内核在异步读取时遇到坏句柄。
      response.setResponseData(handle.fd)
    } catch (error) {
      fs.closeSync(handle)
      throw new Error('传递课件文件句柄失败：' + (error as Error).message)
    }
  }
}
