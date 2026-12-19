// 集中复用按钮和编辑框的主题样式，页面只保留布局与交互差异。
type ButtonTone = 'normal' | 'primary' | 'danger'

export class StudyButtonStyle implements AttributeModifier<ButtonAttribute> {
  private readonly tone: ButtonTone

  constructor(tone: ButtonTone = 'normal') {
    this.tone = tone
  }

  applyNormalAttribute(instance: ButtonAttribute): void {
    instance
      .fontSize($r('app.float.font_body'))
      .backgroundColor(this.tone === 'primary' ? $r('app.color.pine') : $r('app.color.pine_soft'))
      .fontColor(
        this.tone === 'primary'
          ? $r('app.color.on_pine')
          : this.tone === 'danger'
            ? $r('app.color.danger')
            : $r('app.color.pine'),
      )
  }
}

export class StudyInputStyle implements AttributeModifier<TextInputAttribute> {
  applyNormalAttribute(instance: TextInputAttribute): void {
    instance
      .fontSize($r('app.float.font_body'))
      .fontColor($r('app.color.ink'))
      .backgroundColor($r('app.color.surface_2'))
  }
}

export class StudyAreaStyle implements AttributeModifier<TextAreaAttribute> {
  applyNormalAttribute(instance: TextAreaAttribute): void {
    instance
      .fontSize($r('app.float.font_body'))
      .fontColor($r('app.color.ink'))
      .backgroundColor($r('app.color.surface_2'))
  }
}

// 这些修饰器不保存页面状态，可供不同页面安全复用。
export const studyButtonStyle: StudyButtonStyle = new StudyButtonStyle()
export const primaryButtonStyle: StudyButtonStyle = new StudyButtonStyle('primary')
export const dangerButtonStyle: StudyButtonStyle = new StudyButtonStyle('danger')
export const studyInputStyle: StudyInputStyle = new StudyInputStyle()
export const studyAreaStyle: StudyAreaStyle = new StudyAreaStyle()
