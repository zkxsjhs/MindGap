// 桌面显示专注倒计时与下一节课，点击进入原生专注栏目。
const storage: LocalStorage = new LocalStorage()

@Entry(storage)
@Component
struct FocusCard {
  @LocalStorageProp('title') private title: string = '准备好开始了吗'
  @LocalStorageProp('timerText') private timerText: string = '开始专注'
  @LocalStorageProp('remainingMs') private remainingMs: number = 0
  @LocalStorageProp('running') @Watch('syncClock') private running: boolean = false
  @LocalStorageProp('updatedAt') @Watch('syncClock') private updatedAt: number = 0
  @LocalStorageProp('nextName') private nextName: string = '暂无下一节课'
  @LocalStorageProp('nextTime') private nextTime: string = ''
  @LocalStorageProp('nextLocation') private nextLocation: string = ''
  private clock: TextTimerController = new TextTimerController()

  private syncClock(): void {
    this.clock.reset()
    if (this.running) this.clock.start()
    else this.clock.pause()
  }

  build() {
    Column({ space: 8 }) {
      Text('MindGap · 专注').fontSize($r('app.float.font_caption')).fontColor($r('app.color.pine')).width('100%')
      Text(this.title).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).maxLines(1).width('100%')
      if (this.running) {
        TextTimer({ isCountDown: true, count: this.remainingMs, controller: this.clock }).format('mm:ss')
          .fontSize($r('app.float.font_card_clock')).fontWeight(FontWeight.Bold).fontColor($r('app.color.pine'))
          .onAppear(() => { this.syncClock() })
      } else {
        Text(this.timerText).fontSize($r('app.float.font_card_clock')).fontWeight(FontWeight.Bold).fontColor($r('app.color.pine'))
      }
      Text(this.nextName).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).maxLines(1).width('100%')
      Text(this.nextTime + ' ' + this.nextLocation).fontSize($r('app.float.font_caption'))
        .fontColor($r('app.color.muted')).maxLines(2).width('100%')
    }.padding(16).width('100%').height('100%').alignItems(HorizontalAlign.Start)
      .backgroundColor($r('app.color.surface')).borderRadius(18)
      .onClick(() => {
        postCardAction(this, { action: 'router', abilityName: 'EntryAbility', params: { route: 'focus' } })
      })
  }
}
