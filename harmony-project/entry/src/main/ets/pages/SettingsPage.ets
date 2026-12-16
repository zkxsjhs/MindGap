// 保存原生 AI 连接、学情偏好并执行真实连接测试。
import { StudyStore } from '../service/StudyStore'
import { AiSettings } from '../model/Models'
import { AiService } from '../service/AiService'
import { SectionTitle } from '../components/StudyUi'

@Component
export struct SettingsPage {
  @ObjectLink store: StudyStore
  stack: NavPathStack = new NavPathStack()
  @State private base: string = ''
  @State private model: string = ''
  @State private apiKey: string = ''
  @State private grade: string = ''
  @State private major: string = ''
  @State private status: string = ''
  @State private busy: boolean = false
  private service: AiService = new AiService()

  aboutToAppear(): void {
    const settings = this.store.data.aiSettings
    this.base = settings.baseUrl
    this.model = settings.model
    this.apiKey = settings.apiKey
    this.grade = settings.prefs.grade
    this.major = settings.prefs.major
  }

  aboutToDisappear(): void { this.service.cancel() }

  private settings(): AiSettings {
    return {
      useMock: false, preset: '自定义', baseUrl: this.base.trim(), model: this.model.trim(),
      apiKey: this.apiKey.trim(), temperature: this.store.data.aiSettings.temperature,
      connectMode: 'direct', verifiedAt: 0, profiles: [],
      prefs: { grade: this.grade, major: this.major, style: 'concise', guided: true }
    }
  }

  private async save(): Promise<void> {
    this.status = await this.store.saveAi(this.settings()) ? '连接设置已保存' : '保存失败'
  }

  private async test(): Promise<void> {
    this.busy = true
    this.status = '正在读取服务模型列表…'
    try {
      const settings = this.settings()
      const models = await this.service.test(settings)
      settings.verifiedAt = Date.now()
      if (await this.store.saveAi(settings)) this.status = '连接成功。可用模型 ' + models.slice(0, 12).join('、')
    } catch (error) { this.status = '连接失败：' + (error as Error).message }
    finally { this.busy = false }
  }

  build() {
    Scroll() {
      Column({ space: 14 }) {
        SectionTitle({ title: 'AI 连接' })
        Text('填写支持 OpenAI 接口的 HTTPS 地址。请求从本机发出。密钥保存在应用私有存储。')
          .fontSize($r('app.float.font_body')).fontColor($r('app.color.muted'))
        TextInput({ text: this.base, placeholder: '服务地址，如 https://api.deepseek.com' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2'))
          .onChange(value => { this.base = value })
        TextInput({ text: this.model, placeholder: '模型名称' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.model = value })
        TextInput({ text: this.apiKey, placeholder: 'API Key' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).type(InputType.Password)
          .onChange(value => { this.apiKey = value })
        TextInput({ text: this.grade, placeholder: '年级（选填）' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.grade = value })
        TextInput({ text: this.major, placeholder: '专业（选填）' }).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink')).backgroundColor($r('app.color.surface_2')).onChange(value => { this.major = value })
        Row({ space: 10 }) {
          Button('保存连接').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).enabled(!this.busy).onClick(() => { this.save() })
          Button(this.busy ? '测试中…' : '测试连接').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).enabled(!this.busy).onClick(() => { this.test() })
        }
        Text(this.status).fontSize($r('app.float.font_body')).fontColor($r('app.color.ink_2'))
        Button('打开 AI 助手').fontSize($r('app.float.font_body')).backgroundColor($r('app.color.pine_soft')).fontColor($r('app.color.pine')).onClick(() => { this.stack.pushPath({ name: 'AiPage' }) })
        SectionTitle({ title: '外观与数据' })
        Text('主题跟随系统深浅模式。课程、笔记、代码和专注记录保存在当前应用沙箱，课件删除后仍保留笔记。')
          .fontSize($r('app.float.font_body')).fontColor($r('app.color.muted'))
      }.padding(20).width('100%').alignItems(HorizontalAlign.Start)
    }.height('100%')
  }
}
