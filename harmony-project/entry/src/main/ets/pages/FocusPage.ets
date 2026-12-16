// 专注控制和学习记录，所有状态转移由 Timer 核心处理。
import { StudyStore } from '../service/StudyStore'
import { FocusSession, Course, TimerSettings } from '../model/Models'
import { clockText, remainingTime, focusMinutes } from '../core/NativeStudy'
import { SectionTitle, EmptyState } from '../components/StudyUi'

@Component
export struct FocusPage {
  @ObjectLink store: StudyStore
  @Prop now: number
  @State private title: string = ''
  @State private minutes: string = '25'
  @State private rest: string = '5'
  @State private courseId: string = ''

  aboutToAppear(): void {
    this.minutes = this.store.data.timerSettings.focusMinutes.toString()
    this.rest = this.store.data.timerSettings.shortBreakMinutes.toString()
    this.title = this.store.data.timerState.title
    this.courseId = this.store.data.timerState.courseId ?? ''
  }

  private choices(): SelectOption[] {
    const options: SelectOption[] = [{ value: '不关联课程' }]
    return options.concat(this.store.data.courses.map((course: Course): SelectOption => {
      return { value: course.name }
    }))
  }

  private begin(): void {
    const focus = Number(this.minutes)
    const rest = Number(this.rest)
    if (!Number.isInteger(focus) || focus < 1 || focus > 180 ||
      !Number.isInteger(rest) || rest < 1 || rest > 60) {
      this.store.error = '专注时长应为 1–180 分钟，休息为 1–60 分钟'
      return
    }
    const old = this.store.data.timerSettings
    const settings: TimerSettings = {
      focusMinutes: focus, shortBreakMinutes: rest, longBreakMinutes: old.longBreakMinutes,
      longBreakEvery: old.longBreakEvery, autoStartNext: old.autoStartNext, soundOn: old.soundOn
    }
    const courseId = this.store.data.courses.some(course => course.id === this.courseId) ? this.courseId : undefined
    this.store.dispatch({ type: 'start', title: this.title, courseId: courseId }, settings)
  }

  private finish(): void {
    this.getUIContext().showAlertDialog({
      title: '结束本轮？', message: '已专注满一分钟会保存实际学习时长。',
      primaryButton: { value: '继续学习', action: () => { console.debug('继续本轮') } },
      secondaryButton: { value: '结束', action: () => { this.store.dispatch({ type: 'finish' }) } }
    })
  }

  build() {
    Scroll() {
      Column({ space: 16 }) {
        Text(this.store.data.timerState.phase === 'idle' ? '留出一段专心的时间' :
          this.store.data.timerState.phase === 'paused' ? '已暂停' :
          this.store.data.timerState.phase === 'focusing' ? '正在专注' : '休息一下')
          .fontSize($r('app.float.font_title')).fontColor($r('app.color.ink'))
        Text(this.store.data.timerState.phase === 'idle' ? this.minutes + ':00' :
          clockText(remainingTime(this.store.data.timerState, this.now)))
          .fontSize($r('app.float.font_clock')).fontWeight(FontWeight.Bold)
          .fontColor($r('app.color.pine')).fontFamily('monospace')
        if (this.store.data.timerState.phase === 'idle') {
          TextInput({ text: this.title, placeholder: '这次想完成什么？' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.title = value })
          Text('专注 / 休息（分钟）').fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
          Row({ space: 10 }) {
            TextInput({ text: this.minutes, placeholder: '专注分钟' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).type(InputType.Number)
              .onChange(value => { this.minutes = value }).layoutWeight(1)
            TextInput({ text: this.rest, placeholder: '休息分钟' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).type(InputType.Number)
              .onChange(value => { this.rest = value }).layoutWeight(1)
          }
          Select(this.choices()).font({ size: $r('app.float.font_body') })
          .optionFont({ size: $r('app.float.font_body') }).selectedOptionFont({ size: $r('app.float.font_body') }).fontColor($r('app.color.ink')).value(this.store.data.courses.find(c => c.id === this.courseId)?.name ?? '不关联课程')
            .onSelect((index: number) => { this.courseId = this.store.data.courses[index - 1]?.id ?? '' })
          Button('开始专注').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.begin() })
            .backgroundColor($r('app.color.pine')).fontColor($r('app.color.on_pine'))
        } else {
          Text(this.store.data.timerState.title).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink'))
          Row({ space: 12 }) {
            Button(this.store.data.timerState.phase === 'paused' ? '继续' :
              this.store.data.timerState.endAt === 0 ? '开始休息' : '暂停').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine'))
              .onClick(() => {
                this.store.dispatch({ type: this.store.data.timerState.phase === 'paused' ? 'resume' :
                  this.store.data.timerState.endAt === 0 ? 'start' : 'pause' })
              })
            Button('结束本轮').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.finish() })
          }
        }
        Text('今日累计 ' + focusMinutes(this.store.data, this.now) + ' 分钟')
          .fontSize($r('app.float.font_body')).fontColor($r('app.color.muted'))
        SectionTitle({ title: '学习记录' })
        if (!this.store.data.sessions.length) {
          EmptyState({ title: '还没有专注记录', detail: '完成一轮，或专注满一分钟后结束，即可留下记录。' })
        }
        ForEach(this.store.data.sessions.slice().reverse().slice(0, 30), (row: FocusSession) => {
          Text(row.title + ' · ' + Math.floor(row.actualSeconds / 60) + ' 分钟 · ' +
            new Date(row.endedAt).toLocaleString())
            .fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).width('100%')
        }, (row: FocusSession) => row.id)
      }.padding(20).width('100%')
    }.height('100%')
  }
}
