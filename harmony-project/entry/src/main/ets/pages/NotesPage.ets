// 编辑和检索本机笔记，保留课件页码锚点。
import { StudyStore } from '../service/StudyStore'
import { Note, NoteAnchor } from '../model/Models'
import { findNotes } from '../core/NativeStudy'
import { ReaderRoute } from '../navpages/ReaderPage'
import { SectionTitle, EmptyState } from '../components/StudyUi'

export interface NoteRoute { fileId?: string; page?: number; text?: string }

@Component
export struct NotesPage {
  @ObjectLink store: StudyStore
  stack: NavPathStack = new NavPathStack()
  route: NoteRoute = {}
  @State private editingId: string = ''
  @State private title: string = ''
  @State private content: string = ''
  @State private tags: string = ''
  @State private keyword: string = ''
  @State private anchor: NoteAnchor | undefined = undefined

  private initialized: boolean = false
  private cleanDraft: string = ''

  private fingerprint(): string {
    return JSON.stringify([this.editingId, this.title, this.content, this.tags,
      this.anchor?.fileId ?? '', (this.anchor?.page ?? 0).toString()])
  }

  private confirmDiscard(action: () => void): void {
    if (this.fingerprint() === this.cleanDraft) { action(); return }
    this.getUIContext().showAlertDialog({
      title: '放弃未保存的修改？', message: '当前编辑内容还没有保存。',
      primaryButton: { value: '继续编辑', action: () => { console.debug('保留编辑内容') } },
      secondaryButton: { value: '放弃修改', action: action }
    })
  }

  aboutToAppear(): void {
    if (this.initialized) return
    this.initialized = true
    this.cleanDraft = this.fingerprint()
    if (this.route.fileId) {
      this.anchor = { fileId: this.route.fileId, page: this.route.page ?? 1 }
      this.title = '第 ' + (this.route.page ?? 1) + ' 页笔记'
      this.content = this.route.text ?? ''
    }
  }

  private reset(): void {
    this.editingId = ''
    this.title = ''
    this.content = ''
    this.tags = ''
    this.anchor = undefined
    this.cleanDraft = this.fingerprint()
  }

  private edit(note: Note): void {
    this.editingId = note.id
    this.title = note.title
    this.content = note.content
    this.tags = note.tags.join(',')
    this.anchor = note.anchor
    this.cleanDraft = this.fingerprint()
  }

  private save(): void {
    if (!this.title.trim()) { this.store.error = '请填写笔记标题'; return }
    const old = this.store.data.notes.find(row => row.id === this.editingId)
    const now = Date.now()
    const note: Note = {
      id: this.editingId || StudyStore.id(), title: this.title.trim(), content: this.content,
      tags: this.tags.split(/[,，]/).map(tag => tag.trim()).filter(tag => tag.length > 0),
      courseId: old?.courseId, anchor: this.anchor, pinned: old?.pinned ?? false,
      createdAt: old?.createdAt ?? now, updatedAt: now
    }
    if (this.store.update(seed => { seed.notes = seed.notes.filter(row => row.id !== note.id).concat(note) })) this.reset()
  }

  private remove(note: Note): void {
    this.getUIContext().showAlertDialog({
      title: '删除笔记？', message: note.title,
      primaryButton: { value: '保留', action: () => { console.debug('保留笔记') } },
      secondaryButton: { value: '删除', action: () => {
        if (this.store.update(seed => { seed.notes = seed.notes.filter(row => row.id !== note.id) }) &&
          this.editingId === note.id) this.reset()
      } }
    })
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        SectionTitle({ title: this.editingId ? '编辑笔记' : '新建笔记' })
        TextInput({ text: this.title, placeholder: '笔记标题' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.title = value })
        TextArea({ text: this.content, placeholder: '记录你的理解，支持保存 Markdown 原文' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2'))
          .height(200).onChange(value => { this.content = value })
        TextInput({ text: this.tags, placeholder: '标签，用逗号分隔' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.tags = value })
        if (this.anchor) {
          Text('关联课件第 ' + this.anchor.page + ' 页').fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
        }
        Row({ space: 10 }) {
          Button('保存笔记').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.save() })
          Button('清空编辑').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.confirmDiscard(() => { this.reset() }) })
        }
        SectionTitle({ title: '我的笔记' })
        TextInput({ text: this.keyword, placeholder: '搜索标题、正文或标签' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.keyword = value })
        if (!findNotes(this.store.data.notes, this.keyword).length) {
          EmptyState({ title: this.keyword ? '没有找到笔记' : '还没有笔记', detail: '可以直接新建，也可以从课件阅读页记录。' })
        }
        ForEach(findNotes(this.store.data.notes, this.keyword), (note: Note) => {
          Column({ space: 10 }) {
            Text((note.pinned ? '★ ' : '') + note.title).fontSize($r('app.float.font_title'))
              .fontColor($r('app.color.ink')).width('100%')
            Text(note.content).maxLines(3).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink_2')).width('100%')
            Row({ space: 8 }) {
              Button('编辑').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.confirmDiscard(() => { this.edit(note) }) })
              Button(note.pinned ? '取消置顶' : '置顶').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => {
                this.store.update(seed => {
                  const row = seed.notes.find(item => item.id === note.id)
                  if (row) row.pinned = !row.pinned
                })
              })
              Button('删除').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).fontColor($r('app.color.danger')).onClick(() => { this.remove(note) })
            }
            if (note.anchor) {
              Button('回到第 ' + note.anchor.page + ' 页').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => {
                const route: ReaderRoute = { fileId: note.anchor?.fileId, page: note.anchor?.page }
                this.stack.pushPathByName('ReaderPage', route)
              })
            }
          }.padding(16).width('100%').backgroundColor($r('app.color.surface')).borderRadius(16)
        }, (note: Note) => note.id)
      }.padding(20).width('100%')
    }.height('100%')
  }
}
