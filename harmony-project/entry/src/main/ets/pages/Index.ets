// 七个原生栏目与阅读、笔记、AI 的统一导航根。
import { common } from '@kit.AbilityKit'
import { StudyStore } from '../service/StudyStore'
import { WidgetService } from '../service/WidgetService'
import { HomePage } from './HomePage'
import { SchedulePage } from './SchedulePage'
import { FocusPage } from './FocusPage'
import { LibraryPage } from './LibraryPage'
import { NotesPage } from './NotesPage'
import { NoteRoute } from '../model/Routes'
import { SnippetsPage } from './SnippetsPage'
import { SettingsPage } from './SettingsPage'
import { AiPage } from './AiPage'
import { ReaderPage } from '../navpages/ReaderPage'

@Entry
@Component
struct Index {
  @State private store: StudyStore | undefined = undefined
  @State private failure: string = ''
  @State private now: number = Date.now()
  @State private tab: number = 0
  @StorageLink('mindgapRoute') @Watch('followRoute') private route: string = ''
  private stack: NavPathStack = new NavPathStack()
  private ticker: number = -1

  aboutToAppear(): void {
    this.initialize()
    this.ticker = setInterval(() => {
      this.now = Date.now()
      this.store?.settle()
    }, 1000)
  }

  private initialize(): void {
    this.failure = ''
    try {
      const context = this.getUIContext().getHostContext() as common.UIAbilityContext
      const store = new StudyStore(context)
      store.onChanged = () => {
        WidgetService.refresh(context)
          .then(() => {
            store.cardError = ''
          })
          .catch((error: Error) => {
            store.cardError = '卡片更新失败：' + error.message
          })
      }
      this.store = store
      store.settle()
      store.onChanged()
      store.refreshFiles()
      this.followRoute()
    } catch (error) {
      this.failure = (error as Error).message
    }
  }

  aboutToDisappear(): void {
    if (this.ticker >= 0) clearInterval(this.ticker)
  }

  onPageShow(): void {
    this.store?.settle()
    this.store?.onChanged()
    this.store?.refreshFiles()
  }

  private followRoute(): void {
    if (this.route.startsWith('focus')) {
      this.stack.clear()
      this.tab = 2
    }
  }

  @Builder
  private tabLabel(label: string, index: number) {
    Text(label).fontSize($r('app.float.font_body')).fontWeight(FontWeight.Medium)
      .fontColor(this.tab === index ? $r('app.color.pine') : $r('app.color.muted'))
      .padding({ left: 14, right: 14 }).height('100%').textAlign(TextAlign.Center)
  }

  @Builder
  destination(name: string, param: Object) {
    if (name === 'ReaderPage') {
      ReaderPage()
    } else if (name === 'NotePage' && this.store) {
      NavDestination() {
        NotesPage({ store: this.store, stack: this.stack, route: param as NoteRoute })
      }.title('课件笔记').backgroundColor($r('app.color.bg'))
    } else if (name === 'AiPage' && this.store) {
      NavDestination() { AiPage({ store: this.store }) }.title('学习助手')
        .backgroundColor($r('app.color.bg'))
    }
  }

  build() {
    Navigation(this.stack) {
      if (this.store) {
        Column() {
          if (this.store.error || this.store.cardError) {
            Text(this.store.error || this.store.cardError).fontSize($r('app.float.font_caption'))
              .fontColor($r('app.color.danger')).padding(12).width('100%')
              .onClick(() => { if (this.store) { this.store.error = ''; this.store.cardError = '' } })
          }
          Tabs({ index: this.tab, barPosition: BarPosition.Start }) {
            TabContent() { HomePage({ store: this.store, now: this.now, onTab: (tab: number) => { this.tab = tab } }) }.tabBar(this.tabLabel('今日', 0))
            TabContent() { SchedulePage({ store: this.store }) }.tabBar(this.tabLabel('课程表', 1))
            TabContent() { FocusPage({ store: this.store, now: this.now }) }.tabBar(this.tabLabel('专注', 2))
            TabContent() { LibraryPage({ store: this.store, stack: this.stack }) }.tabBar(this.tabLabel('课件', 3))
            TabContent() { NotesPage({ store: this.store, stack: this.stack }) }.tabBar(this.tabLabel('笔记', 4))
            TabContent() { SnippetsPage({ store: this.store }) }.tabBar(this.tabLabel('代码', 5))
            TabContent() { SettingsPage({ store: this.store, stack: this.stack }) }.tabBar(this.tabLabel('设置', 6))
          }.barMode(BarMode.Scrollable).barHeight(52)
            .layoutWeight(1)
            .onChange((index: number) => { this.tab = index })
        }.width('100%').height('100%')
      } else {
        Column({ space: 16 }) {
          Text(this.failure).fontSize($r('app.float.font_body')).fontColor($r('app.color.danger'))
          Button('重新读取').fontSize($r('app.float.font_body')).fontColor($r('app.color.pine'))
            .backgroundColor($r('app.color.pine_soft')).onClick(() => { this.initialize() })
        }.padding(20)
      }
    }.title('MindGap').mode(NavigationMode.Stack).navDestination(this.destination)
      .backgroundColor($r('app.color.bg')).onNavBarStateChange((visible: boolean) => {
        if (visible) { this.store?.refreshFiles(); this.store?.settle(); this.store?.onChanged() }
      })
  }
}
