// 原生界面的响应式数据入口，持久化成功后再发布新状态。
import { common } from '@kit.AbilityKit'
import { util } from '@kit.ArkTS'
import { StudySeed, StudyFile, AiSettings, TimerSettings } from '../model/Models'
import { timerReducer, TimerEvent } from '../core/Timer'
import { StudyStorage, cloneSeed } from './StudyStorage'
import { FileService } from './FileService'

@Observed
export class StudyStore {
  data: StudySeed
  files: StudyFile[] = []
  error: string = ''
  cardError: string = ''
  private context: common.UIAbilityContext
  private filesRequest: number = 0
  onChanged: () => void = () => { console.debug('学习数据已更新') }

  constructor(context: common.UIAbilityContext) {
    this.context = context
    this.data = StudyStorage.load(context, true, (message: string) => { this.error = message })
  }

  update(change: (data: StudySeed) => void): boolean {
    try {
      const next = cloneSeed(this.data)
      change(next)
      StudyStorage.save(this.context, next)
      this.data = next
      this.error = ''
    } catch (error) {
      this.error = '保存失败：' + (error as Error).message
      return false
    }
    // 数据已经提交，刷新失败不能让调用方误以为需要再次保存。
    try { this.onChanged() }
    catch { this.cardError = '数据已保存，卡片刷新未完成，请稍后重试' }
    return true
  }

  dispatch(event: TimerEvent, settings?: TimerSettings): void {
    this.update(seed => {
      if (settings) seed.timerSettings = JSON.parse(JSON.stringify(settings)) as TimerSettings
      const result = timerReducer(seed.timerState, event, Date.now(), seed.timerSettings)
      seed.timerState = result.state
      if (result.record && !seed.sessions.some(row => row.id === result.record?.id)) {
        seed.sessions.push(result.record)
      }
    })
  }

  settle(): void {
    if (this.data.timerState.endAt > 0 && Date.now() >= this.data.timerState.endAt) this.dispatch({ type: 'tick' })
  }

  courseColor(): string {
    const value = this.context.resourceManager.getColorSync($r('app.color.pine').id)
    return '#' + (value >>> 0).toString(16).padStart(8, '0').slice(2)
  }

  async refreshFiles(): Promise<void> {
    const request = ++this.filesRequest
    try {
      const files = await FileService.list(this.context)
      if (request === this.filesRequest) this.files = files
    } catch (error) {
      if (request === this.filesRequest) this.error = '读取课件失败：' + (error as Error).message
    }
  }

  async importFile(): Promise<void> {
    try {
      await FileService.pick(this.context)
      await this.refreshFiles()
    } catch (error) {
      this.error = (error as Error).message
    }
  }

  async deleteFile(file: StudyFile): Promise<void> {
    try {
      await FileService.remove(this.context, file)
    } catch (error) {
      this.error = '删除课件失败：' + (error as Error).message
    } finally { await this.refreshFiles() }
  }

  async saveAi(settings: AiSettings): Promise<boolean> {
    try {
      const submitted = JSON.parse(JSON.stringify(settings)) as AiSettings
      await StudyStorage.saveAi(this.context, submitted)
      // 等待凭据落盘后再读取最新界面状态，保留等待期间新增的笔记等数据。
      const next = cloneSeed(this.data)
      next.aiSettings = submitted
      this.data = next
      this.error = ''
      return true
    } catch (error) {
      this.error = '保存连接失败：' + (error as Error).message
      return false
    }
  }

  static id(): string {
    return 'u-' + util.generateRandomUUID()
  }
}
