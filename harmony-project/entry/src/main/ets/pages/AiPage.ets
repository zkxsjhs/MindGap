// 展示真实模型回答，发送成功后保存对话，回答须确认才能另存笔记。
import { StudyStore } from '../service/StudyStore'
import { AiService } from '../service/AiService'
import { ChatMessage, Conversation, Note } from '../model/Models'
import { SectionTitle, EmptyState } from '../components/StudyUi'
import { confirmAction } from '../components/StudyDialogs'
import { studyButtonStyle, studyAreaStyle } from '../components/StudyStyles'

@Component
export struct AiPage {
  @ObjectLink store: StudyStore
  @State private question: string = ''
  @State private answer: string = ''
  @State private answerQuestion: string = ''
  @State private status: string = ''
  @State private busy: boolean = false
  private service: AiService = new AiService()
  private generation: number = 0

  aboutToDisappear(): void {
    this.cancel()
  }

  private cancel(): void {
    this.generation += 1
    this.service.cancel()
    if (this.busy) this.status = '已取消，可重新发送'
    this.busy = false
  }

  private async send(): Promise<void> {
    const prompt = this.question.trim()
    if (!prompt) return
    const generation = ++this.generation
    this.busy = true
    this.answer = ''
    this.answerQuestion = ''
    this.status = '正在等待模型回答…'
    try {
      const settings = this.store.data.aiSettings
      const text = await this.service.chat(settings, [
        {
          role: 'system',
          content:
            '你是学习助手。用简洁中文帮助学生理解问题，先解释思路。学生年级：' +
            settings.prefs.grade +
            '；专业：' +
            settings.prefs.major,
        },
        { role: 'user', content: prompt },
      ])
      if (this.generation !== generation) return
      const now = Date.now()
      const messages: ChatMessage[] = [
        { id: StudyStore.id(), role: 'user', content: prompt, createdAt: now },
        { id: StudyStore.id(), role: 'assistant', content: text, createdAt: now },
      ]
      const conversation: Conversation = {
        id: StudyStore.id(),
        title: prompt.slice(0, 32),
        messages: messages,
        updatedAt: now,
      }
      this.answer = text
      this.answerQuestion = prompt
      this.status = this.store.update((seed) => {
        seed.conversations.push(conversation)
      })
        ? '回答已保存'
        : '回答已收到，保存失败'
    } catch (error) {
      if (this.generation === generation) this.status = '请求失败：' + (error as Error).message
    } finally {
      if (this.generation === generation) this.busy = false
    }
  }

  private saveNote(): void {
    const title = this.answerQuestion.slice(0, 60) || 'AI 学习笔记'
    const answer = this.answer
    confirmAction(this.getUIContext(), {
      title: '另存为笔记？',
      message: '请核对 AI 内容，确认后新增笔记。',
      confirmLabel: '保存',
      cancelLabel: '继续核对',
      onConfirm: () => {
        const now = Date.now()
        const note: Note = {
          id: StudyStore.id(),
          title: title,
          content: answer,
          tags: ['AI'],
          createdAt: now,
          updatedAt: now,
        }
        if (
          this.store.update((seed) => {
            seed.notes.push(note)
          })
        )
          this.status = '已保存到笔记'
      },
    })
  }

  build() {
    Scroll() {
      Column({ space: 14 }) {
        SectionTitle({ title: '学习助手' })
        TextArea({ text: this.question, placeholder: '输入学习问题，或粘贴需要理解的材料' })
          .attributeModifier(studyAreaStyle)
          .height(140)
          .enabled(!this.busy).onChange(value => { this.question = value })
        Row({ space: 12 }) {
          Button(this.busy ? '回答中…' : '发送')
            .attributeModifier(studyButtonStyle)
            .enabled(!this.busy && !!this.question.trim())
            .onClick(() => { this.send() })
          if (this.busy) {
            Button('取消').attributeModifier(studyButtonStyle).onClick(() => {
              this.cancel()
            })
          }
        }
        Text(this.status).fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
        if (this.answer) {
          Text(this.answer).copyOption(CopyOptions.InApp).fontSize($r('app.float.font_body'))
            .fontColor($r('app.color.ink')).width('100%')
          Button('另存笔记').attributeModifier(studyButtonStyle).onClick(() => { this.saveNote() })
        }
        SectionTitle({ title: '历史对话' })
        if (!this.store.data.conversations.length) {
          EmptyState({ title: '还没有对话', detail: '在设置里保存服务地址、模型和 Key 后即可提问。' })
        }
        ForEach(this.store.data.conversations.slice().reverse(), (row: Conversation) => {
          Button(row.title).enabled(!this.busy).attributeModifier(studyButtonStyle).onClick(() => {
            this.question = row.messages.find(message => message.role === 'user')?.content ?? ''
            this.answerQuestion = this.question
            this.answer = row.messages.find(message => message.role === 'assistant')?.content ?? ''
          })
        }, (row: Conversation) => row.id)
      }.padding(20).width('100%').alignItems(HorizontalAlign.Start)
    }.height('100%')
  }
}
