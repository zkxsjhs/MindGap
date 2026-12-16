// 原生界面的响应式数据入口，持久化成功后再发布新状态。
import { common } from '@kit.AbilityKit'
import { util } from '@kit.ArkTS'
import { StudySeed, StudyFile, AiSettings } from '../model/Models'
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
  onChanged: () => void = () => { console.debug('学习数据已更新') }

  constructor(context: common.UIAbilityContext) {
    this.context = context
    this.data = StudyStorage.load(context)
  }

  update(change: (data: StudySeed) => void): boolean {
    try {
      const next = cloneSeed(this.data)
      change(next)
      StudyStorage.save(this.context, next)
      this.data = next
      this.error = ''
      this.onChanged()
      return true
    } catch (error) {
      this.error = '保存失败：' + (error as Error).message
      return false
    }
  }

  dispatch(event: TimerEvent): void {
    this.update(seed => {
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
    try {
      this.files = await FileService.list(this.context)
    } catch (error) {
      this.error = '读取课件失败：' + (error as Error).message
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
      await this.refreshFiles()
    } catch (error) {
      this.error = '删除课件失败：' + (error as Error).message
    }
  }

  async saveAi(settings: AiSettings): Promise<boolean> {
    try {
      await StudyStorage.saveAi(this.context, settings)
      return this.update(seed => { seed.aiSettings = settings })
    } catch (error) {
      this.error = '保存连接失败：' + (error as Error).message
      return false
    }
  }

  static id(): string {
    return 'u-' + util.generateRandomUUID()
  }
}
