// 记录桌面卡片 ID，并用同一份沙箱数据推送卡片快照。
import { common } from '@kit.AbilityKit'
import { preferences } from '@kit.ArkData'
import { formBindingData, formProvider } from '@kit.FormKit'
import { cardData, FocusCardData } from '../core/NativeStudy'
import { StudyStorage } from './StudyStorage'

export class WidgetService {
  static snapshot(context: common.Context): FocusCardData {
    return cardData(StudyStorage.load(context), Date.now())
  }

  private static ids(context: common.Context): preferences.Preferences {
    preferences.removePreferencesFromCacheSync(context, 'mindgap_forms')
    return preferences.getPreferencesSync(context, { name: 'mindgap_forms' })
  }

  static async remember(context: common.Context, id: string): Promise<void> {
    const store = WidgetService.ids(context)
    store.putSync(id, true)
    await store.flush()
  }

  static async remove(context: common.Context, id: string): Promise<void> {
    const store = WidgetService.ids(context)
    store.deleteSync(id)
    await store.flush()
  }

  static async update(context: common.Context, id: string): Promise<void> {
    await formProvider.updateForm(id, formBindingData.createFormBindingData(WidgetService.snapshot(context)))
  }

  static async refresh(context: common.Context): Promise<void> {
    // 重新取得持久化 ID，支持卡片扩展和主界面分别启动。
    const all = await WidgetService.ids(context).getAll()
    const ids = Object.keys(all)
    const failures: string[] = []
    for (const id of ids) {
      try { await WidgetService.update(context, id) }
      catch { failures.push(id) }
    }
    if (failures.length) throw new Error(failures.length + ' 张卡片暂未刷新，请在桌面重试')
  }
}
