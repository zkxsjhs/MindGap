// 记录桌面卡片 ID，并用同一份沙箱数据推送卡片快照。
import { common } from '@kit.AbilityKit'
import { preferences } from '@kit.ArkData'
import { formBindingData, formProvider } from '@kit.FormKit'
interface WidgetState {
  title: string
  endAt: number
  remainingMs: number
  nextName: string
  nextTime: string
  nextAt: number
  nextLocation: string
}

interface FocusCardData {
  title: string
  timerText: string
  remainingMs: number
  endAt: number
  running: boolean
  nextName: string
  nextTime: string
  nextLocation: string
  updatedAt: number
}

function label(value: string, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value.slice(0, 90) : fallback
}

function time(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0
}

function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return Math.floor(seconds / 60).toString().padStart(2, '0') + ':' + (seconds % 60).toString().padStart(2, '0')
}

export class WidgetService {
  private static pending: Promise<void> = Promise.resolve()

  private static enqueue(operation: () => Promise<void>): Promise<void> {
    const next = WidgetService.pending.then(operation)
    WidgetService.pending = next.catch(() => { console.warn('卡片操作未完成，可在下次刷新时重试') })
    return next
  }

  static publish(context: common.Context, value: string): Promise<void> {
    return WidgetService.enqueue(async () => {
      const cache = preferences.getPreferencesSync(context, { name: 'desk_widget' })
      cache.putSync('current', value)
      await cache.flush()
      await WidgetService.refreshNow(context)
    })
  }

  static snapshot(context: common.Context): FocusCardData {
    preferences.removePreferencesFromCacheSync(context, 'desk_widget')
    const store = preferences.getPreferencesSync(context, { name: 'desk_widget' })
    const value = store.getSync('current', '{}')
    const data = JSON.parse(typeof value === 'string' ? value : '{}') as WidgetState
    const now = Date.now()
    const endAt = time(data.endAt)
    const expired = endAt > 0 && endAt <= now
    const remaining = endAt ? Math.max(0, endAt - now) : time(data.remainingMs)
    const hasNext = time(data.nextAt) >= now
    return {
      title: expired ? '本轮已结束' : label(data.title, '准备好开始了吗'),
      timerText: expired ? '查看记录' : remaining ? clock(remaining) : '开始专注',
      remainingMs: remaining, endAt: endAt, running: endAt > now,
      nextName: hasNext || !data.nextAt ? label(data.nextName, '暂无下一节课') : '查看今天的课表',
      nextTime: hasNext ? label(data.nextTime, '') : '',
      nextLocation: hasNext ? label(data.nextLocation, '') : '',
      updatedAt: now
    }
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
