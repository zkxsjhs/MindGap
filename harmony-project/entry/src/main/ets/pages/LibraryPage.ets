// 管理本机 PDF 和 PPTX，导入后交给共享阅读内核。
import { StudyStore } from '../service/StudyStore'
import { StudyFile } from '../model/Models'
import { ReaderRoute } from '../model/Routes'
import { EmptyState } from '../components/StudyUi'
import { confirmDelete } from '../components/StudyDialogs'
import { studyButtonStyle, primaryButtonStyle, dangerButtonStyle } from '../components/StudyStyles'

@Component
export struct LibraryPage {
  @ObjectLink store: StudyStore
  stack: NavPathStack = new NavPathStack()
  @State private picking: boolean = false

  private remove(file: StudyFile): void {
    confirmDelete(
      this.getUIContext(),
      '删除课件？',
      '将删除本机副本，保留笔记。原始文档不受影响。',
      () => {
        this.store.deleteFile(file)
      },
    )
  }

  build() {
    Scroll() {
      Column({ space: 14 }) {
        Button(this.picking ? '正在导入…' : '导入 PDF / PPTX')
          .attributeModifier(primaryButtonStyle)
          .enabled(!this.picking)
          .onClick(async () => {
            this.picking = true
            await this.store.importFile()
            this.picking = false
          })
        if (!this.store.files.length) {
          EmptyState({ title: '从第一份课件开始', detail: '文件保存在本机应用沙箱，阅读位置会自动保存。' })
        }
        ForEach(this.store.files, (file: StudyFile) => {
          Column({ space: 10 }) {
            Text(file.name)
              .fontSize($r('app.float.font_title'))
              .fontColor($r('app.color.ink'))
              .width('100%')
            Text(file.type.toUpperCase() + ' · ' + Math.ceil(file.size / 1024) + ' KB · 第 ' + file.lastPage + ' 页')
              .fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted')).width('100%')
            Row({ space: 12 }) {
              Button('继续阅读').attributeModifier(studyButtonStyle).onClick(() => {
                const route: ReaderRoute = { fileId: file.id, page: file.lastPage }
                this.stack.pushPathByName('ReaderPage', route)
              })
              Button('删除').attributeModifier(dangerButtonStyle).onClick(() => { this.remove(file) })
            }
          }.padding(16).width('100%').backgroundColor($r('app.color.surface')).borderRadius(16)
        }, (file: StudyFile) => file.id)
      }.padding(20).width('100%')
    }.height('100%').onAppear(() => { this.store.refreshFiles() })
  }
}
