// 沙箱原子保存业务数据，AI 凭据单独保存在应用私有 preferences。
import { common } from '@kit.AbilityKit'
import { preferences } from '@kit.ArkData'
import { util } from '@kit.ArkTS'
import { fileIo as fs } from '@kit.CoreFileKit'
import { StudySeed, AiSettings } from '../model/Models'

export function cloneSeed(seed: StudySeed): StudySeed {
  return JSON.parse(JSON.stringify(seed)) as StudySeed
}

export class StudyStorage {
  static load(context: common.Context): StudySeed {
    const path = context.filesDir + '/study.json'
    const text = fs.accessSync(path) ? fs.readTextSync(path) :
      util.TextDecoder.create('utf-8').decodeToString(context.resourceManager.getRawFileContentSync('seed.json'))
    const seed = JSON.parse(text) as StudySeed
    if (!seed || !seed.semester || !seed.timerState || !seed.aiSettings ||
      !Array.isArray(seed.courses) || !Array.isArray(seed.sessions) || !Array.isArray(seed.notes) ||
      !Array.isArray(seed.snippets) || !Array.isArray(seed.conversations)) {
      throw new Error('本机数据不完整，请保留应用数据并检查 study.json')
    }
    const prefs = preferences.getPreferencesSync(context, { name: 'mindgap_ai' })
    const credential = prefs.getSync('settings', '')
    if (typeof credential === 'string' && credential.length) seed.aiSettings = JSON.parse(credential) as AiSettings
    return seed
  }

  static save(context: common.Context, seed: StudySeed): void {
    const data = cloneSeed(seed)
    data.aiSettings.apiKey = ''
    data.aiSettings.profiles = []
    const path = context.filesDir + '/study.json'
    const temp = path + '.tmp'
    const file = fs.openSync(temp, fs.OpenMode.CREATE | fs.OpenMode.WRITE_ONLY | fs.OpenMode.TRUNC)
    try {
      fs.writeSync(file.fd, JSON.stringify(data))
      fs.fsyncSync(file.fd)
    } finally {
      fs.closeSync(file)
    }
    fs.renameSync(temp, path)
  }

  static async saveAi(context: common.Context, settings: AiSettings): Promise<void> {
    const prefs = preferences.getPreferencesSync(context, { name: 'mindgap_ai' })
    prefs.putSync('settings', JSON.stringify(settings))
    await prefs.flush()
  }
}
