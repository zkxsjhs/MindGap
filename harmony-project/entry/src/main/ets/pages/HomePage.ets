// 展示本日课程、专注统计与常用入口。
import { StudyStore } from '../service/StudyStore'
import { cardData } from '../core/NativeStudy'
import { dateKey } from '../core/Dates'
import { getCoursesOn, ScheduledCourse } from '../core/Schedule'
import { EmptyState, SectionTitle } from '../components/StudyUi'

@Component
export struct HomePage {
  @ObjectLink store: StudyStore
  @Prop now: number
  onTab: (tab: number) => void = () => { console.debug('选择栏目') }

  private rows(): ScheduledCourse[] {
    return this.store.data.semester.startDate ?
      getCoursesOn(this.now, this.store.data.semester, this.store.data.courses) : []
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        Text(dateKey(this.now)).fontSize($r('app.float.font_body')).fontColor($r('app.color.muted'))
        Text('把今天的一点时间，留给学习。').fontSize($r('app.float.font_heading'))
          .fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        Row({ space: 16 }) {
          Column({ space: 6 }) {
            Text(cardData(this.store.data, this.now).todayMinutes.toString())
              .fontSize($r('app.float.font_clock')).fontWeight(FontWeight.Bold).fontColor($r('app.color.pine'))
            Text('今日专注 · 分钟').fontSize($r('app.float.font_body')).fontColor($r('app.color.muted'))
          }.layoutWeight(1)
          Button('去专注').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.onTab(2) })
            .backgroundColor($r('app.color.pine')).fontColor($r('app.color.on_pine'))
        }.padding(20).width('100%').backgroundColor($r('app.color.pine_soft')).borderRadius(18)
        SectionTitle({ title: '下一节课' })
        Text(cardData(this.store.data, this.now).nextName).fontSize($r('app.float.font_title'))
          .fontColor($r('app.color.ink')).width('100%')
        Text(cardData(this.store.data, this.now).nextTime + ' ' + cardData(this.store.data, this.now).nextLocation)
          .fontSize($r('app.float.font_body')).fontColor($r('app.color.muted')).width('100%')
        SectionTitle({ title: '今日课程' })
        if (this.rows().length === 0) {
          EmptyState({ title: '今天没有安排课程', detail: '先设置学期和课程，也可以从一次专注开始。' })
          Button('管理课表').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.onTab(1) })
        }
        ForEach(this.rows(), (row: ScheduledCourse) => {
          Column({ space: 5 }) {
            Text(row.startTime + '–' + row.endTime + '  ' + row.course.name)
              .fontSize($r('app.float.font_body')).fontColor($r('app.color.ink'))
            Text(row.course.location || '未填写地点').fontSize($r('app.float.font_caption'))
              .fontColor($r('app.color.muted'))
          }.alignItems(HorizontalAlign.Start).padding(16).width('100%')
            .backgroundColor($r('app.color.surface')).borderRadius(12)
        }, (row: ScheduledCourse) => row.course.id + '-' + row.sessionIdx)
      }.padding(20).width('100%').alignItems(HorizontalAlign.Start)
    }.height('100%')
  }
}
