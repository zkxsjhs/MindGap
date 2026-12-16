// 原生入口以 Navigation 装载课件导入和阅读页。
import { ReaderPage, ReaderRoute } from '../navpages/ReaderPage'

@Entry
@Component
struct Index {
  private stack: NavPathStack = new NavPathStack()

  @Builder
  destination(name: string) {
    if (name === 'ReaderPage') { ReaderPage() }
  }

  build() {
    Navigation(this.stack) {
      Button('打开课件库').onClick(() => {
        const route: ReaderRoute = {}
        this.stack.pushPathByName('ReaderPage', route)
      })
    }.title('MindGap').mode(NavigationMode.Stack).navDestination(this.destination)
  }
}
