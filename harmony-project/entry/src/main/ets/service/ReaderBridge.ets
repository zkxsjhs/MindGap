// 只向本地 viewer 暴露四个回调。虚拟地址必须与当前打开的文件 ID 完全相同。
import { common } from '@kit.AbilityKit'
import { StudyFile } from '../model/Models'
import { FileService } from './FileService'

export const FILE_BASE: string = 'https://studydock.local/file/'

export interface ReaderEvents {
  ready: (count: number) => void
  page: (current: number) => void
  text: (value: string) => void
  error: (message: string) => void
}

export class ReaderBridge {
  private events: ReaderEvents | undefined = undefined

  bind(events: ReaderEvents): void { this.events = events }
  release(): void { this.events = undefined }

  onReady(count: number): void {
    if (Number.isInteger(count) && count > 0) this.events?.ready(count)
  }
  onPageChange(current: number): void {
    if (Number.isInteger(current) && current > 0) this.events?.page(current)
  }
  onPageText(value: string): void {
    if (typeof value === 'string') this.events?.text(value)
  }
  onError(message: string): void {
    this.events?.error(typeof message === 'string' && message.length > 0 ? message : '课件加载失败')
  }
}

export function interceptFile(url: string, active: StudyFile | undefined,
  context: common.UIAbilityContext): WebResourceResponse | null {
  if (!url.startsWith(FILE_BASE)) return null
  const response = new WebResourceResponse()
  // rawfile 页面的来源可能序列化为 null，请求不携带凭据，只返回当前已选文件。
  const cors: Header = { headerKey: 'Access-Control-Allow-Origin', headerValue: '*' }
  const cache: Header = { headerKey: 'Cache-Control', headerValue: 'no-store' }
  response.setResponseHeader([cors, cache])
  if (!active || url !== FILE_BASE + active.id) {
    response.setResponseCode(404)
    response.setReasonMessage('Not Found')
    response.setResponseMimeType('text/plain')
    response.setResponseData('文件不存在')
    return response
  }
  try {
    response.setResponseMimeType('application/octet-stream')
    response.setResponseCode(200)
    response.setReasonMessage('OK')
    FileService.setContent(context, active, response)
  } catch (error) {
    response.setResponseCode(500)
    response.setReasonMessage('File Read Failed')
    response.setResponseMimeType('text/plain')
    response.setResponseData('读取沙箱文件失败：' + (error as Error).message)
  }
  return response
}
