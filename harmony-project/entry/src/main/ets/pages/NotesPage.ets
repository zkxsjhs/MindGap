// 编辑和检索本机笔记，保留课件页码锚点。
import { StudyStore } from '../service/StudyStore'
import { Note, NoteAnchor } from '../model/Models'
import { findNotes } from '../core/NativeStudy'
import { ReaderRoute, NoteRoute } from '../model/Routes'
import { SectionTitle, EmptyState } from '../components/StudyUi'
import { confirmDelete, confirmDiscard } from '../components/StudyDialogs'
import {
  studyButtonStyle,
  dangerButtonStyle,
  studyInputStyle,
  studyAreaStyle,
} from '../components/StudyStyles'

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
    return JSON.stringify([
      this.editingId,
      this.title,
      this.content,
      this.tags,
      this.anchor?.fileId ?? '',
      (this.anchor?.page ?? 0).toString(),
    ])
  }

  private confirmDiscard(action: () => void): void {
    confirmDiscard(this.getUIContext(), this.fingerprint() !== this.cleanDraft, action)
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
    if (!this.title.trim()) {
      this.store.error = '请填写笔记标题'
      return
    }
    const old = this.store.data.notes.find((row) => row.id === this.editingId)
    const now = Date.now()
    const note: Note = {
      id: this.editingId || StudyStore.id(),
      title: this.title.trim(),
      content: this.content,
      tags: this.tags
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0),
      courseId: old?.courseId,
      anchor: this.anchor,
      pinned: old?.pinned ?? false,
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
    }
    if (
      this.store.update((seed) => {
        seed.notes = seed.notes.filter((row) => row.id !== note.id).concat(note)
      })
    )
      this.reset()
  }

  private remove(note: Note): void {
    confirmDelete(this.getUIContext(), '删除笔记？', note.title, () => {
      const saved = this.store.update((seed) => {
        seed.notes = seed.notes.filter((row) => row.id !== note.id)
      })
      if (saved && this.editingId === note.id) this.reset()
    })
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        SectionTitle({ title: this.editingId ? '编辑笔记' : '新建笔记' })
        TextInput({ text: this.title, placeholder: '笔记标题' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.title = value })
        TextArea({ text: this.content, placeholder: '记录你的理解，支持保存 Markdown 原文' })
          .attributeModifier(studyAreaStyle)
          .height(200).onChange(value => { this.content = value })
        TextInput({ text: this.tags, placeholder: '标签，用逗号分隔' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.tags = value })
        if (this.anchor) {
          Text('关联课件第 ' + this.anchor.page + ' 页')
            .fontSize($r('app.float.font_caption'))
            .fontColor($r('app.color.muted'))
        }
        Row({ space: 10 }) {
          Button('保存笔记').attributeModifier(studyButtonStyle).onClick(() => { this.save() })
          Button('清空编辑')
            .attributeModifier(studyButtonStyle)
            .onClick(() => { this.confirmDiscard(() => { this.reset() }) })
        }
        SectionTitle({ title: '我的笔记' })
        TextInput({ text: this.keyword, placeholder: '搜索标题、正文或标签' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.keyword = value })
        if (!findNotes(this.store.data.notes, this.keyword).length) {
          EmptyState({ title: this.keyword ? '没有找到笔记' : '还没有笔记', detail: '可以直接新建，也可以从课件阅读页记录。' })
        }
        ForEach(findNotes(this.store.data.notes, this.keyword), (note: Note) => {
          Column({ space: 10 }) {
            Text((note.pinned ? '★ ' : '') + note.title).fontSize($r('app.float.font_title'))
              .fontColor($r('app.color.ink')).width('100%')
            Text(note.content)
              .maxLines(3)
              .fontSize($r('app.float.font_body'))
              .fontColor($r('app.color.ink_2'))
              .width('100%')
            Row({ space: 8 }) {
              Button('编辑')
                .attributeModifier(studyButtonStyle)
                .onClick(() => { this.confirmDiscard(() => { this.edit(note) }) })
              Button(note.pinned ? '取消置顶' : '置顶')
                .attributeModifier(studyButtonStyle)
                .onClick(() => {
                  this.store.update(seed => {
                    const row = seed.notes.find(item => item.id === note.id)
                    if (row) row.pinned = !row.pinned
                  })
                })
              Button('删除').attributeModifier(dangerButtonStyle).onClick(() => { this.remove(note) })
            }
            if (note.anchor) {
              Button('回到第 ' + note.anchor.page + ' 页')
                .attributeModifier(studyButtonStyle)
                .onClick(() => {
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
