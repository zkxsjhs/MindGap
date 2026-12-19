// 服务卡片扩展提供初始数据、系统刷新和移除回调。
import { FormExtensionAbility, formBindingData, formInfo } from '@kit.FormKit'
import { Want } from '@kit.AbilityKit'
import { WidgetService } from '../service/WidgetService'

export default class FocusFormAbility extends FormExtensionAbility {
  onAddForm(want: Want): formBindingData.FormBindingData {
    const id = String(want.parameters?.[formInfo.FormParam.IDENTITY_KEY] ?? '')
    if (id) WidgetService.remember(this.context, id).catch((error: Error) => {
      console.error('保存卡片标识失败：' + error.message)
    })
    try { return formBindingData.createFormBindingData(WidgetService.snapshot(this.context)) }
    catch (error) {
      console.error('读取卡片数据失败：' + (error as Error).message)
      return formBindingData.createFormBindingData({ title: '请打开 MindGap', timerText: '读取失败',
        remainingMs: 0, endAt: 0, running: false, nextName: '应用数据暂不可用', nextTime: '', nextLocation: '',
        todayMinutes: 0, empty: true, updatedAt: Date.now() })
    }
  }

  onUpdateForm(formId: string): void {
    WidgetService.update(this.context, formId).catch((error: Error) => {
      console.error('更新卡片失败：' + error.message)
    })
  }

  onFormEvent(formId: string, message: string): void {
    try {
      const event = JSON.parse(message) as RefreshMessage
      if (event && event.action === 'refresh') this.onUpdateForm(formId)
    } catch { console.warn('忽略无效的卡片刷新请求') }
  }

  onRemoveForm(formId: string): void {
    WidgetService.remove(this.context, formId).catch((error: Error) => {
      console.error('移除卡片标识失败：' + error.message)
    })
  }
}

interface RefreshMessage { action: string }
