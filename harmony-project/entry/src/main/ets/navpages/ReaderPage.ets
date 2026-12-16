// 原生阅读页。Navigation 传入文件 ID 和页码，ArkWeb 负责绘制，ArkUI 显示读取进度及当前页文字。
import { common } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { StudyFile } from '../model/Models'
import { NoteRoute } from '../pages/NotesPage'
import { FileService } from '../service/FileService'
import { FILE_BASE, interceptFile, ReaderBridge, ReaderEvents } from '../service/ReaderBridge'

export interface ReaderRoute {
  fileId?: string
  page?: number
}

@Component
export struct ReaderPage {
  private controller: webview.WebviewController = new webview.WebviewController()
  private bridge: ReaderBridge = new ReaderBridge()
  private webReady: boolean = false
  private alive: boolean = false
  private timeoutId: number = -1
  private requestedPage: number = 1
  @State private files: StudyFile[] = []
  @State private activeId: string = ''
  @State private page: number = 1
  @State private count: number = 0
  @State private text: string = ''
  @State private error: string = ''
  @State private loading: boolean = true
  @State private picking: boolean = false
  @State private initialized: boolean = false
  private route: ReaderRoute = {}
  private stack?: NavPathStack

  private context(): common.UIAbilityContext {
    return this.getUIContext().getHostContext() as common.UIAbilityContext
  }
  private current(): StudyFile | undefined {
    return this.files.find((file: StudyFile) => file.id === this.activeId)
  }

  aboutToAppear(): void {
    this.alive = true
    const events: ReaderEvents = {
      ready: (count: number) => { this.count = count },
      page: (n: number) => { this.page = n; this.rememberPage(n) },
      text: (value: string) => {
        this.clearTimer()
        this.text = value
        this.loading = false
      },
      error: (message: string) => { this.fail(message) }
    }
    this.bridge.bind(events)
  }

  aboutToDisappear(): void {
    this.alive = false
    this.clearTimer()
    this.bridge.release()
    if (this.webReady) this.evaluate('StudyReader.destroy()')
  }

  private clearTimer(): void {
    if (this.timeoutId >= 0) clearTimeout(this.timeoutId)
    this.timeoutId = -1
  }
  private fail(message: string): void {
    if (!this.alive) return
    this.clearTimer()
    this.error = message
    this.loading = false
  }

  private async initialize(): Promise<void> {
    this.error = ''
    this.loading = true
    try {
      const files = await FileService.list(this.context())
      if (!this.alive) return
      this.files = files
      this.initialized = true
      const wanted = this.route.fileId
      const target = wanted ? files.find((file: StudyFile) => file.id === wanted) : files[0]
      if (!target) {
        this.loading = false
        if (wanted) this.error = '找不到要打开的课件，请重新选择或导入。'
        return
      }
      this.selectFile(target, this.route.page ?? target.lastPage)
    } catch (error) { this.fail((error as Error).message) }
  }

  private selectFile(file: StudyFile, page: number): void {
    this.clearTimer()
    this.activeId = file.id
    this.count = 0
    this.page = 1
    this.text = ''
    this.error = ''
    this.loading = true
    this.requestedPage = Number.isInteger(page) && page > 0 ? page : 1
    if (this.webReady) this.openInWeb()
  }

  private openInWeb(): void {
    const file = this.current()
    if (!file || !this.webReady || !this.alive) return
    const url = JSON.stringify(FILE_BASE + file.id)
    const type = JSON.stringify(file.type)
    this.clearTimer()
    this.timeoutId = setTimeout(() => {
      this.fail('阅读器未及时返回，请检查 ArkWeb worker 与虚拟文件响应后重试。')
    }, 45000)
    const call = 'StudyReader.open(' + url + ',' + type + ',' + this.requestedPage + ',true)'
    this.evaluate(call)
  }

  private evaluate(call: string): void {
    const script = 'typeof StudyReader === "undefined" ? "missing" : (void ' + call + ', "started")'
    this.controller.runJavaScript(script).then((result: string) => {
      if (result.includes('missing')) this.fail('阅读器脚本没有加载，请核对 rawfile 资源。')
    }).catch((error: Error) => { this.fail('运行阅读器失败：' + error.message) })
  }

  private move(offset: number): void {
    const next = this.page + offset
    if (next >= 1 && next <= this.count) this.evaluate('StudyReader.goTo(' + next + ')')
  }

  private rememberPage(page: number): void {
    const file = this.current()
    if (!file || page > this.count) return
    file.lastPage = page
    file.pageCount = this.count
    file.lastOpenedAt = Date.now()
    FileService.save(this.context(), file).catch((error: Error) => {
      this.fail('保存阅读位置失败：' + error.message)
    })
  }

  private async importDocument(): Promise<void> {
    this.picking = true
    try {
      const file = await FileService.pick(this.context())
      if (!this.alive || !file) return
      this.files = [file].concat(this.files)
      this.selectFile(file, 1)
    } catch (error) { this.fail('选择或保存课件失败：' + (error as Error).message) }
    finally { if (this.alive) this.picking = false }
  }

  private retry(): void {
    this.error = ''
    if (!this.initialized || !this.current()) { this.initialize(); return }
    this.loading = true
    if (!this.webReady) this.controller.refresh()
    else this.openInWeb()
  }

  private choices(): SelectOption[] {
    return this.files.map((file: StudyFile): SelectOption => {
      const choice: SelectOption = { value: file.name }
      return choice
    })
  }

  @Builder
  private controls() {
    Row({ space: 8 }) {
      if (this.files.length > 0) {
        Select(this.choices()).font({ size: $r('app.float.font_body') })
          .optionFont({ size: $r('app.float.font_body') }).selectedOptionFont({ size: $r('app.float.font_body') }).fontColor($r('app.color.ink'))
          .selected(this.files.findIndex((file: StudyFile) => file.id === this.activeId))
          .value(this.current()?.name ?? '选择课件')
          .onSelect((index: number) => {
            const file = this.files[index]
            if (file) this.selectFile(file, file.lastPage)
          })
          .layoutWeight(1).height(44)
      }
      Button(this.picking ? '导入中…' : '导入课件').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).height(44).enabled(!this.picking)
        .onClick(() => { this.importDocument() })
    }.width('100%')
    if (this.loading) { Text('正在读取课件…').fontSize($r('app.float.font_body')) }
    if (this.error.length > 0) {
      Row({ space: 8 }) {
        Text(this.error).layoutWeight(1).fontSize($r('app.float.font_body')).fontColor($r('app.color.danger'))
        Button('重试').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).height(40).onClick(() => { this.retry() })
      }.width('100%')
    } else if (this.initialized && this.files.length === 0) {
      Text('尚无课件，请导入第一份 PDF 或 PPTX。').fontSize($r('app.float.font_body'))
    }
  }

  @Builder
  private viewer() {
    Web({ src: $rawfile('reader/viewer.html'), controller: this.controller })
      .javaScriptAccess(true).fileAccess(true)
      .javaScriptProxy({
        object: this.bridge, name: 'harmonyBridge', controller: this.controller,
        methodList: ['onReady', 'onPageChange', 'onPageText', 'onError']
      })
      .onInterceptRequest((event) => {
        if (!event) return null
        return interceptFile(event.request.getRequestUrl(), this.current(), this.context())
      })
      .onPageEnd(() => { this.webReady = true; this.openInWeb() })
      .onErrorReceive((event) => {
        if (event && event.request.isMainFrame()) this.fail('ArkWeb 无法加载阅读器：' + event.error.getErrorInfo())
      })
      .width('100%').layoutWeight(1)
  }

  build() {
    NavDestination() {
      Column({ space: 8 }) {
        this.controls()
        this.viewer()
        Row({ space: 10 }) {
          Button('上一页').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).height(40).enabled(this.page > 1 && !this.loading).onClick(() => { this.move(-1) })
          Text('第 ' + this.page + ' / ' + this.count + ' 页').fontSize($r('app.float.font_body'))
          Button('下一页').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).height(40).enabled(this.page < this.count && !this.loading).onClick(() => { this.move(1) })
        }
        if (this.count > 0) {
          Button('记录本页笔记').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => {
            const route: NoteRoute = { fileId: this.activeId, page: this.page, text: this.text }
            this.stack?.pushPathByName('NotePage', route)
          })
          Text(this.text.length > 0 ? this.text : '此页没有可提取的文字。')
            .fontSize($r('app.float.font_body')).maxLines(3).textOverflow({ overflow: TextOverflow.Ellipsis }).width('100%')
        }
      }.height('100%').width('100%').padding(12)
    }.backgroundColor($r('app.color.bg')).title('课件阅读').onReady((context: NavDestinationContext) => {
      this.stack = context.pathStack
      const param = context.pathInfo.param as ReaderRoute
      if (param) this.route = param
      this.initialize()
    })
  }
}
