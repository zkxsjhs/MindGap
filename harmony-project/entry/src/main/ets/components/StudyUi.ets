// 页面统一的空状态、区块标题和辅助文字。
@Component
export struct EmptyState {
  title: string = ''
  detail: string = ''

  build() {
    Column({ space: 10 }) {
      Text(this.title).fontSize($r('app.float.font_title')).fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.ink'))
      Text(this.detail).fontSize($r('app.float.font_body')).fontColor($r('app.color.muted'))
        .textAlign(TextAlign.Center)
    }.padding(28).width('100%').backgroundColor($r('app.color.surface_2')).borderRadius(18)
  }
}

@Component
export struct SectionTitle {
  title: string = ''
  build() {
    Text(this.title).fontSize($r('app.float.font_title')).fontWeight(FontWeight.Bold)
      .fontColor($r('app.color.ink')).width('100%').margin({ top: 16, bottom: 8 })
  }
}
