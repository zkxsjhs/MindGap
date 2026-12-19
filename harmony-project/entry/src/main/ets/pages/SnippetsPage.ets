// 本机代码片段的编辑、收藏、检索与复制。
import { pasteboard } from '@kit.BasicServicesKit'
import { StudyStore } from '../service/StudyStore'
import { Snippet } from '../model/Models'
import { findSnippets } from '../core/NativeStudy'
import { EmptyState, SectionTitle } from '../components/StudyUi'
import { confirmDelete, confirmDiscard } from '../components/StudyDialogs'
import {
  studyButtonStyle,
  dangerButtonStyle,
  studyInputStyle,
  studyAreaStyle,
} from '../components/StudyStyles'

@Component
export struct SnippetsPage {
  @ObjectLink store: StudyStore
  @State private editingId: string = ''
  @State private title: string = ''
  @State private language: string = 'text'
  @State private code: string = ''
  @State private description: string = ''
  @State private tags: string = ''
  @State private keyword: string = ''
  @State private status: string = ''

  private cleanDraft: string = ''

  private initialized: boolean = false

  aboutToAppear(): void {
    if (this.initialized) return
    this.initialized = true
    this.cleanDraft = this.fingerprint()
  }

  private fingerprint(): string {
    return JSON.stringify([
      this.editingId,
      this.title,
      this.language,
      this.code,
      this.description,
      this.tags,
    ])
  }

  private confirmDiscard(action: () => void): void {
    confirmDiscard(this.getUIContext(), this.fingerprint() !== this.cleanDraft, action)
  }

  private edit(snippet: Snippet): void {
    this.editingId = snippet.id
    this.title = snippet.title
    this.language = snippet.language
    this.code = snippet.code
    this.description = snippet.description
    this.tags = snippet.tags.join(',')
    this.cleanDraft = this.fingerprint()
  }

  private reset(): void {
    this.editingId = ''
    this.title = ''
    this.code = ''
    this.description = ''
    this.tags = ''
    this.cleanDraft = this.fingerprint()
  }

  private save(): void {
    if (!this.title.trim() || !this.code.trim()) {
      this.store.error = '请填写标题和代码'
      return
    }
    const old = this.store.data.snippets.find((row) => row.id === this.editingId)
    const now = Date.now()
    const snippet: Snippet = {
      id: this.editingId || StudyStore.id(),
      title: this.title.trim(),
      language: this.language.trim() || 'text',
      code: this.code,
      description: this.description,
      tags: this.tags
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0),
      courseId: old?.courseId,
      starred: old?.starred ?? false,
      useCount: old?.useCount ?? 0,
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
    }
    if (
      this.store.update((seed) => {
        seed.snippets = seed.snippets.filter((row) => row.id !== snippet.id).concat(snippet)
      })
    )
      this.reset()
  }

  private remove(snippet: Snippet): void {
    confirmDelete(this.getUIContext(), '删除代码片段？', snippet.title, () => {
      const saved = this.store.update((seed) => {
        seed.snippets = seed.snippets.filter((row) => row.id !== snippet.id)
      })
      if (saved && this.editingId === snippet.id) this.reset()
    })
  }

  private async copy(snippet: Snippet): Promise<void> {
    try {
      await pasteboard
        .getSystemPasteboard()
        .setData(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, snippet.code))
      this.store.update((seed) => {
        const row = seed.snippets.find((item) => item.id === snippet.id)
        if (row) row.useCount += 1
      })
      this.status = '已复制'
    } catch (error) {
      this.status = '复制失败：' + (error as Error).message
    }
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        SectionTitle({ title: this.editingId ? '编辑代码片段' : '新建代码片段' })
        TextInput({ text: this.title, placeholder: '片段标题' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.title = value })
        TextInput({ text: this.language, placeholder: '语言，如 typescript' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.language = value })
        TextArea({ text: this.code, placeholder: '粘贴代码' })
          .attributeModifier(studyAreaStyle)
          .fontFamily('monospace')
          .height(200)
          .onChange(value => { this.code = value })
        TextInput({ text: this.description, placeholder: '用途说明' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.description = value })
        TextInput({ text: this.tags, placeholder: '标签，用逗号分隔' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.tags = value })
        Row({ space: 10 }) {
          Button('保存片段').attributeModifier(studyButtonStyle).onClick(() => { this.save() })
          Button('清空编辑')
            .attributeModifier(studyButtonStyle)
            .onClick(() => { this.confirmDiscard(() => { this.reset() }) })
        }
        Text(this.status).fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
        SectionTitle({ title: '我的代码库' })
        TextInput({ text: this.keyword, placeholder: '搜索标题、代码、语言或标签' })
          .attributeModifier(studyInputStyle)
          .onChange(value => { this.keyword = value })
        if (!findSnippets(this.store.data.snippets, this.keyword).length) {
          EmptyState({ title: '暂无匹配代码', detail: '保存常用代码，按语言或标签快速找到。' })
        }
        ForEach(findSnippets(this.store.data.snippets, this.keyword), (snippet: Snippet) => {
          Column({ space: 10 }) {
            Text((snippet.starred ? '★ ' : '') + snippet.title + ' · ' + snippet.language)
              .fontSize($r('app.float.font_title')).fontColor($r('app.color.ink')).width('100%')
            Text(snippet.code)
              .fontFamily('monospace')
              .maxLines(5)
              .fontSize($r('app.float.font_body'))
              .fontColor($r('app.color.ink_2')).width('100%')
            Row({ space: 8 }) {
              Button('编辑').attributeModifier(studyButtonStyle).onClick(() => {
                this.confirmDiscard(() => { this.edit(snippet) })
              })
              Button('复制').attributeModifier(studyButtonStyle).onClick(() => { this.copy(snippet) })
              Button(snippet.starred ? '取消收藏' : '收藏')
                .attributeModifier(studyButtonStyle)
                .onClick(() => {
                  this.store.update(seed => {
                    const row = seed.snippets.find(item => item.id === snippet.id)
                    if (row) row.starred = !row.starred
                  })
                })
            }
            Button('删除')
              .attributeModifier(dangerButtonStyle)
              .onClick(() => { this.remove(snippet) })
          }.padding(16).width('100%').backgroundColor($r('app.color.surface')).borderRadius(16)
        }, (snippet: Snippet) => snippet.id)
      }.padding(20).width('100%')
    }.height('100%')
  }
}
