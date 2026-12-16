// 本机代码片段的编辑、收藏、检索与复制。
import { pasteboard } from '@kit.BasicServicesKit'
import { StudyStore } from '../service/StudyStore'
import { Snippet } from '../model/Models'
import { findSnippets } from '../core/NativeStudy'
import { EmptyState, SectionTitle } from '../components/StudyUi'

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
    return JSON.stringify([this.editingId, this.title, this.language, this.code, this.description, this.tags])
  }

  private confirmDiscard(action: () => void): void {
    if (this.fingerprint() === this.cleanDraft) { action(); return }
    this.getUIContext().showAlertDialog({
      title: '放弃未保存的修改？', message: '当前编辑内容还没有保存。',
      primaryButton: { value: '继续编辑', action: () => { console.debug('保留编辑内容') } },
      secondaryButton: { value: '放弃修改', action: action }
    })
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
    if (!this.title.trim() || !this.code.trim()) { this.store.error = '请填写标题和代码'; return }
    const old = this.store.data.snippets.find(row => row.id === this.editingId)
    const now = Date.now()
    const snippet: Snippet = {
      id: this.editingId || StudyStore.id(), title: this.title.trim(), language: this.language.trim() || 'text',
      code: this.code, description: this.description,
      tags: this.tags.split(/[,，]/).map(tag => tag.trim()).filter(tag => tag.length > 0),
      courseId: old?.courseId, starred: old?.starred ?? false, useCount: old?.useCount ?? 0,
      createdAt: old?.createdAt ?? now, updatedAt: now
    }
    if (this.store.update(seed => {
      seed.snippets = seed.snippets.filter(row => row.id !== snippet.id).concat(snippet)
    })) this.reset()
  }

  private remove(snippet: Snippet): void {
    this.getUIContext().showAlertDialog({
      title: '删除代码片段？', message: snippet.title,
      primaryButton: { value: '保留', action: () => { console.debug('保留代码') } },
      secondaryButton: { value: '删除', action: () => {
        if (this.store.update(seed => { seed.snippets = seed.snippets.filter(row => row.id !== snippet.id) }) &&
          this.editingId === snippet.id) this.reset()
      } }
    })
  }

  private async copy(snippet: Snippet): Promise<void> {
    try {
      await pasteboard.getSystemPasteboard().setData(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, snippet.code))
      this.store.update(seed => {
        const row = seed.snippets.find(item => item.id === snippet.id)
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
        TextInput({ text: this.title, placeholder: '片段标题' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.title = value })
        TextInput({ text: this.language, placeholder: '语言，如 typescript' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.language = value })
        TextArea({ text: this.code, placeholder: '粘贴代码' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).fontFamily('monospace').height(200)
          .onChange(value => { this.code = value })
        TextInput({ text: this.description, placeholder: '用途说明' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.description = value })
        TextInput({ text: this.tags, placeholder: '标签，用逗号分隔' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.tags = value })
        Row({ space: 10 }) {
          Button('保存片段').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.save() })
          Button('清空编辑').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.confirmDiscard(() => { this.reset() }) })
        }
        Text(this.status).fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
        SectionTitle({ title: '我的代码库' })
        TextInput({ text: this.keyword, placeholder: '搜索标题、代码、语言或标签' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.keyword = value })
        if (!findSnippets(this.store.data.snippets, this.keyword).length) {
          EmptyState({ title: '暂无匹配代码', detail: '保存常用代码，按语言或标签快速找到。' })
        }
        ForEach(findSnippets(this.store.data.snippets, this.keyword), (snippet: Snippet) => {
          Column({ space: 10 }) {
            Text((snippet.starred ? '★ ' : '') + snippet.title + ' · ' + snippet.language)
              .fontSize($r('app.float.font_title')).fontColor($r('app.color.ink')).width('100%')
            Text(snippet.code).fontFamily('monospace').maxLines(5).fontSize($r('app.float.font_body'))
              .fontColor($r('app.color.ink_2')).width('100%')
            Row({ space: 8 }) {
              Button('编辑').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => {
                this.confirmDiscard(() => { this.edit(snippet) })
              })
              Button('复制').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.copy(snippet) })
              Button(snippet.starred ? '取消收藏' : '收藏').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => {
                this.store.update(seed => {
                  const row = seed.snippets.find(item => item.id === snippet.id)
                  if (row) row.starred = !row.starred
                })
              })
            }
            Button('删除').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).fontColor($r('app.color.danger')).onClick(() => { this.remove(snippet) })
          }.padding(16).width('100%').backgroundColor($r('app.color.surface')).borderRadius(16)
        }, (snippet: Snippet) => snippet.id)
      }.padding(20).width('100%')
    }.height('100%')
  }
}
