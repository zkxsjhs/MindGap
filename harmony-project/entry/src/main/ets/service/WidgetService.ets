// 记录桌面卡片 ID，并用同一份沙箱数据推送卡片快照。
import { common } from '@kit.AbilityKit'
import { preferences } from '@kit.ArkData'
import { formBindingData, formProvider } from '@kit.FormKit'
import { cardData, FocusCardData } from '../core/NativeStudy'
import { StudyStorage } from './StudyStorage'

export class WidgetService {
  private static pending: Promise<void> = Promise.resolve()

  private static enqueue(operation: () => Promise<void>): Promise<void> {
    const next = WidgetService.pending.then(operation)
    WidgetService.pending = next.catch(() => { console.warn('卡片操作未完成，可在下次刷新时重试') })
    return next
  }

  static snapshot(context: common.Context): FocusCardData {
    return cardData(StudyStorage.load(context, false), Date.now())
  }

  private static ids(context: common.Context): preferences.Preferences {
    preferences.removePreferencesFromCacheSync(context, 'mindgap_forms')
    return preferences.getPreferencesSync(context, { name: 'mindgap_forms' })
  }

  static remember(context: common.Context, id: string): Promise<void> {
    return WidgetService.enqueue(async () => {
      const store = WidgetService.ids(context)
      store.putSync(id, true)
      await store.flush()
    })
  }

  static remove(context: common.Context, id: string): Promise<void> {
    return WidgetService.enqueue(async () => {
      const store = WidgetService.ids(context)
      store.deleteSync(id)
      await store.flush()
    })
  }

  private static async updateNow(context: common.Context, id: string): Promise<void> {
    await formProvider.updateForm(id, formBindingData.createFormBindingData(WidgetService.snapshot(context)))
  }

  static update(context: common.Context, id: string): Promise<void> {
    return WidgetService.enqueue(() => WidgetService.updateNow(context, id))
  }

  static refresh(context: common.Context): Promise<void> {
    return WidgetService.enqueue(() => WidgetService.refreshNow(context))
  }

  private static async refreshNow(context: common.Context): Promise<void> {
    // 重新取得持久化 ID，支持卡片扩展和主界面分别启动。
    const all = await WidgetService.ids(context).getAll()
    const ids = Object.keys(all)
    const failures: string[] = []
    for (const id of ids) {
      try { await WidgetService.updateNow(context, id) }
      catch { failures.push(id) }
    }
    if (failures.length) throw new Error(failures.length + ' 张卡片暂未刷新，请在桌面重试')
  }
}
