// 沙箱原子保存业务数据，AI 凭据单独保存在应用私有 preferences。
import { common } from '@kit.AbilityKit'
import { preferences } from '@kit.ArkData'
import { util } from '@kit.ArkTS'
import { fileIo as fs } from '@kit.CoreFileKit'
import { StudySeed, AiSettings } from '../model/Models'
import { parseSeed, serializeSeed, parseAiSettings, validateAiSettings } from '../core/NativeSnapshot'
import { SerialQueue } from './SerialQueue'

export function cloneSeed(seed: StudySeed): StudySeed {
  return JSON.parse(JSON.stringify(seed)) as StudySeed
}

export class StudyStorage {
  private static aiWrites: SerialQueue = new SerialQueue()

  static load(context: common.Context, withCredentials: boolean = true,
    onCredentialError?: (message: string) => void): StudySeed {
    const path = context.filesDir + '/study.json'
    const text = fs.accessSync(path) ? fs.readTextSync(path) :
      util.TextDecoder.create('utf-8').decodeToString(context.resourceManager.getRawFileContentSync('seed.json'))
    const seed = parseSeed(text)
    if (!withCredentials) return seed
    const prefs = preferences.getPreferencesSync(context, { name: 'mindgap_ai' })
    const credential = prefs.getSync('settings', '')
    if (typeof credential === 'string' && credential.length) {
      try { seed.aiSettings = parseAiSettings(credential) }
      catch {
        if (!onCredentialError) throw new Error('AI 连接配置无法读取，请重新保存连接')
        onCredentialError('AI 连接配置无法读取，学习数据已保留，请到设置中重新保存连接')
      }
    }
    return seed
  }

  static save(context: common.Context, seed: StudySeed): void {
    const text = serializeSeed(seed)
    const expectedBytes = new util.TextEncoder().encodeInto(text).byteLength
    const path = context.filesDir + '/study.json'
    const temp = path + '.tmp'
    const file = fs.openSync(temp, fs.OpenMode.CREATE | fs.OpenMode.WRITE_ONLY | fs.OpenMode.TRUNC)
    try {
      const written = fs.writeSync(file.fd, text)
      if (written !== expectedBytes) throw new Error('数据未完整写入，请检查可用存储空间后重试')
      fs.fsyncSync(file.fd)
    } finally {
      fs.closeSync(file)
    }
    fs.renameSync(temp, path)
  }

  static async saveAi(context: common.Context, settings: AiSettings): Promise<void> {
    validateAiSettings(settings)
    const saved = JSON.parse(JSON.stringify(settings)) as AiSettings
    return StudyStorage.aiWrites.run(() => StudyStorage.writeAi(context, saved))
  }

  private static async writeAi(context: common.Context, settings: AiSettings): Promise<void> {
    const prefs = preferences.getPreferencesSync(context, { name: 'mindgap_ai' })
    const previous = prefs.getSync('settings', '')
    try {
      prefs.putSync('settings', JSON.stringify(settings))
      await prefs.flush()
    } catch {
      prefs.putSync('settings', previous)
      throw new Error('连接配置未能保存，请检查可用存储空间后重试')
    }
  }
}
