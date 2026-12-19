// 创建主窗口，装载应用导航根。
import { UIAbility, Want } from '@kit.AbilityKit'
import { window } from '@kit.ArkUI'

export default class EntryAbility extends UIAbility {
  onCreate(want: Want): void {
    this.route(want)
  }

  onNewWant(want: Want): void {
    this.route(want)
  }

  private route(want: Want): void {
    if (want.parameters?.route === 'focus') AppStorage.setOrCreate('mindgapRoute', 'focus-' + Date.now())
  }

  onWindowStageCreate(stage: window.WindowStage): void {
    stage.loadContent('pages/Index').catch((error: Error) => {
      console.error('主窗口加载失败：' + error.message)
    })
  }
}
