// 设置校历和多时段课程，调用共享核心展开当天课表。
import { StudyStore } from '../service/StudyStore'
import { Course, CourseSession, SemesterConfig, PeriodTime } from '../model/Models'
import { dateKey, addDays } from '../core/Dates'
import { getCoursesOn, ScheduledCourse } from '../core/Schedule'
import { validateSemester, validateCourse, parsePeriodsText, parseSessionsText } from '../core/NativeStudy'
import { EmptyState, SectionTitle } from '../components/StudyUi'

@Component
export struct SchedulePage {
  @ObjectLink store: StudyStore
  @State private day: string = dateKey(Date.now())
  @State private start: string = ''
  @State private weeks: string = '18'
  @State private periods: string = ''
  @State private editing: string = ''
  @State private name: string = ''
  @State private teacher: string = ''
  @State private location: string = ''
  @State private times: string = ''
  @State private message: string = ''

  private cleanDraft: string = ''

  private fingerprint(): string {
    return JSON.stringify([this.editing, this.name, this.teacher, this.location, this.times])
  }

  private confirmDiscard(action: () => void): void {
    if (this.fingerprint() === this.cleanDraft) { action(); return }
    this.getUIContext().showAlertDialog({
      title: '放弃未保存的课程修改？', message: '当前课程编辑内容还没有保存。',
      primaryButton: { value: '继续编辑', action: () => { console.debug('保留课程修改') } },
      secondaryButton: { value: '放弃修改', action: action }
    })
  }

  aboutToAppear(): void {
    if (!this.cleanDraft) this.cleanDraft = this.fingerprint()
    this.start = this.store.data.semester.startDate
    this.weeks = this.store.data.semester.totalWeeks.toString()
    this.periods = this.store.data.semester.periods.map(period =>
      period.index + ',' + period.start + ',' + period.end).join('\n')
  }

  private saveTerm(): void {
    try {
      const periods = parsePeriodsText(this.periods)
      const term: SemesterConfig = { startDate: this.start.trim(), totalWeeks: Number(this.weeks), periods: periods }
      validateSemester(term)
      this.store.data.courses.forEach(course => { validateCourse(course, term, this.store.data.courses) })
      if (this.store.update(seed => { seed.semester = term })) this.message = '学期已保存'
    } catch (error) { this.store.error = (error as Error).message }
  }

  private reset(): void {
    this.editing = ''
    this.name = ''
    this.teacher = ''
    this.location = ''
    this.times = ''
    this.cleanDraft = this.fingerprint()
  }

  private edit(course: Course): void {
    this.editing = course.id
    this.name = course.name
    this.teacher = course.teacher
    this.location = course.location
    this.times = course.sessions.map(session => session.dayOfWeek + ';' + session.startPeriod + ';' +
      session.endPeriod + ';' + session.weeks.join(',')).join('\n')
    this.cleanDraft = this.fingerprint()
  }

  private saveCourse(): void {
    try {
      const sessions = parseSessionsText(this.times, this.store.data.semester.totalWeeks)
      const old = this.store.data.courses.find(course => course.id === this.editing)
      const now = Date.now()
      const course: Course = {
        id: this.editing || StudyStore.id(), name: this.name.trim(), teacher: this.teacher.trim(),
        location: this.location.trim(), color: old?.color || this.store.courseColor(), sessions: sessions,
        createdAt: old?.createdAt ?? now, updatedAt: now
      }
      validateCourse(course, this.store.data.semester, this.store.data.courses)
      if (this.store.update(seed => { seed.courses = seed.courses.filter(row => row.id !== course.id).concat(course) })) {
        this.reset()
        this.message = '课程已保存'
      }
    } catch (error) { this.store.error = (error as Error).message }
  }

  private rows(): ScheduledCourse[] {
    if (!this.store.data.semester.startDate) return []
    return getCoursesOn(this.day, this.store.data.semester, this.store.data.courses)
  }

  private remove(course: Course): void {
    this.getUIContext().showAlertDialog({
      title: '删除课程？', message: course.name + '。学习记录和笔记会保留。',
      primaryButton: { value: '保留', action: () => { console.debug('保留课程') } },
      secondaryButton: { value: '删除', action: () => {
        if (this.store.update(seed => { seed.courses = seed.courses.filter(row => row.id !== course.id) }) &&
          this.editing === course.id) this.reset()
      } }
    })
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        Row({ space: 12 }) {
          Button('前一天').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.day = addDays(this.day, -1) })
          Text(this.day).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).layoutWeight(1)
          Button('后一天').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.day = addDays(this.day, 1) })
        }
        if (!this.rows().length) {
          EmptyState({ title: '这一天没有课程', detail: '设置开学日期，再添加课程。周次按北京时间计算。' })
        }
        ForEach(this.rows(), (row: ScheduledCourse) => {
          Text(row.startTime + '–' + row.endTime + ' ' + row.course.name + ' · ' + row.course.location)
            .fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).width('100%')
        }, (row: ScheduledCourse) => row.course.id + '-' + row.sessionIdx)
        SectionTitle({ title: '学期设置' })
        TextInput({ text: this.start, placeholder: '开学日期 YYYY-MM-DD' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.start = value })
        TextInput({ text: this.weeks, placeholder: '学期周数' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).type(InputType.Number).onChange(value => { this.weeks = value })
        Text('节次时间，每行 编号,开始,结束，如 1,08:00,08:45')
          .fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
        TextArea({ text: this.periods }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).height(160).onChange(value => { this.periods = value })
        Button('保存学期').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.saveTerm() })
        SectionTitle({ title: this.editing ? '编辑课程' : '新建课程' })
        TextInput({ text: this.name, placeholder: '课程名称' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.name = value })
        TextInput({ text: this.teacher, placeholder: '教师' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.teacher = value })
        TextInput({ text: this.location, placeholder: '上课地点' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.location = value })
        Text('每行一个时段，星期一为 1。示例 1;1;2;1-16，每周一第 1–2 节')
          .fontSize($r('app.float.font_caption')).fontColor($r('app.color.muted'))
        TextArea({ text: this.times, placeholder: '星期;起始节;结束节;周次' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).height(100)
          .onChange(value => { this.times = value })
        Row({ space: 12 }) {
          Button('保存课程').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.saveCourse() })
          Button('清空编辑').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.confirmDiscard(() => { this.reset() }) })
        }
        Text(this.message).fontSize($r('app.float.font_caption')).fontColor($r('app.color.success'))
        SectionTitle({ title: '全部课程' })
        ForEach(this.store.data.courses, (course: Course) => {
          Row({ space: 8 }) {
            Text(course.name).layoutWeight(1).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink'))
            Button('编辑').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.confirmDiscard(() => { this.edit(course) }) })
            Button('删除').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).fontColor($r('app.color.danger')).onClick(() => { this.remove(course) })
          }.width('100%')
        }, (course: Course) => course.id)
      }.padding(20).width('100%')
    }.height('100%')
  }
}
