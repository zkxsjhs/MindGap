// ArkWeb 承载本地书桌，ArkUI 负责系统返回、文件选择、启动和异常恢复。
import { common } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { window } from '@kit.ArkUI'
import { DeskBridge, selectFiles } from '../service/DeskBridge'
import { HOME, serve } from '../service/DeskResources'

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController()
  private bridge: DeskBridge = new DeskBridge()
  @StorageLink('mindgapRoute') @Watch('followRoute') private route: string = ''
  @State private ready: boolean = false
  @State private message: string = ''
  private watchdog: number = -1

  private context(): common.UIAbilityContext {
    return this.getUIContext().getHostContext() as common.UIAbilityContext
  }

  aboutToAppear(): void {
    this.bridge.context = this.context()
    this.bridge.onTheme = (dark: boolean) => {
      const bg = dark ? '#0D1714' : '#EDF1EC'
      const ink = dark ? '#FFFFFF' : '#121C18'
      window.getLastWindow(this.context()).then((win: window.Window) => {
        return win.setWindowSystemBarProperties({
          statusBarColor: bg, statusBarContentColor: ink,
          navigationBarColor: bg, navigationBarContentColor: ink
        })
      }).catch(() => console.warn('系统栏沿用默认外观'))
    }
    this.bridge.onReady = () => {
      clearTimeout(this.watchdog)
      this.message = ''
      this.ready = true
      this.followRoute()
    }
    this.bridge.respond = (id: number, state: string) => {
      if (!Number.isSafeInteger(id)) return
      this.run('window.deskReply?.(' + id.toString() + ',' + JSON.stringify(state) + ')')
    }
    this.begin()
  }

  aboutToDisappear(): void {
    clearTimeout(this.watchdog)
    this.ready = false
    this.bridge.reset()
    this.bridge.context = undefined
  }

  private begin(): void {
    clearTimeout(this.watchdog)
    this.ready = false
    this.message = ''
    this.bridge.reset()
    this.watchdog = setTimeout(() => {
      if (!this.ready) this.message = '书桌加载时间较长，请重新打开'
    }, 18000)
  }

  private run(code: string): void {
    if (!this.ready) return
    this.controller.runJavaScript(code).catch(() => { this.message = '书桌已暂停，点击重新打开' })
  }

  private followRoute(): void {
    if (this.ready && this.route.startsWith('focus')) {
      this.route = ''
      this.run('window.deskFocus?.()')
    }
  }

  onPageShow(): void { this.run('window.deskResume?.()') }

  onBackPress(): boolean {
    if (!this.ready) return false
    this.run('window.deskBack?.()')
    return true
  }

  build() {
    Stack() {
      Web({ src: HOME, controller: this.controller })
        .width('100%').height('100%')
        .backgroundColor($r('app.color.bg'))
        .javaScriptAccess(true).domStorageAccess(true).fileAccess(false)
        .zoomAccess(false).multiWindowAccess(false)
        .javaScriptProxy({ object: this.bridge, name: 'MindGapHost',
          methodList: ['ready','theme','leave','widget','copy','save','append','cancel'], controller: this.controller })
        .onInterceptRequest(event => serve(event.request.getRequestUrl(), this.context()))
        .onLoadIntercept(event => {
          const url = event.data.getRequestUrl()
          return url.split('#')[0] !== HOME && url !== 'about:blank'
        })
        .onShowFileSelector(event => {
          selectFiles(this.context(), event.fileSelector, event.result)
            .catch(() => console.warn('文件选择已结束'))
          return true
        })
        .onPageBegin(() => this.begin())
        .onErrorReceive(event => {
          if (event.request.isMainFrame()) this.message = '本机资源暂时无法读取'
        })
        .onRenderExited(() => { this.message = '书桌进程已关闭' })
      if (!this.ready || this.message) {
        Column({ space: 16 }) {
          Image($r('app.media.mindgap')).width(66).height(66)
          Text('MindGap').fontWeight(FontWeight.Bold).fontSize(27).fontColor($r('app.color.ink'))
          if (this.message) {
            Text(this.message).fontSize(15).fontColor($r('app.color.muted'))
            Button('重新打开').backgroundColor($r('app.color.pine')).onClick(() => {
              this.begin()
              this.controller.loadUrl(HOME)
            })
          } else {
            LoadingProgress().width(26).height(26).color($r('app.color.pine'))
          }
        }.width('100%').height('100%').backgroundColor($r('app.color.bg')).justifyContent(FlexAlign.Center)
      }
    }.width('100%').height('100%').backgroundColor($r('app.color.bg'))
  }
}
