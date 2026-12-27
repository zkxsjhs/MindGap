// 使用独立的本地域名加载全部离线内容。请求只映射到随包资源和已知的旧课件，不接受任意路径。
import { common } from '@kit.AbilityKit'
import { fileIo as fs } from '@kit.CoreFileKit'
import { preferences } from '@kit.ArkData'

export const ORIGIN: string = 'https://mindgap.invalid/'
export const HOME: string = ORIGIN + 'index.html'
const FILE_NAME = /^u-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|pptx)$/

function contentType(name: string): string {
  if (name.endsWith('.html')) return 'text/html'
  if (name.endsWith('.js') || name.endsWith('.mjs')) return 'text/javascript'
  if (name.endsWith('.css')) return 'text/css'
  if (name.endsWith('.svg')) return 'image/svg+xml'
  if (name.endsWith('.pdf')) return 'application/pdf'
  if (name.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.json') || name === 'upgrade/desk') return 'application/json'
  return 'application/octet-stream'
}

function oldDesk(context: common.UIAbilityContext): string {
  const path = context.filesDir + '/study.json'
  const result: Record<string, Object> = {}
  if (fs.accessSync(path)) {
    const source = JSON.parse(fs.readTextSync(path)) as Record<string, Object>
    const keys = ['semester', 'courses', 'timerState', 'timerSettings', 'notes', 'snippets', 'sessions']
    keys.forEach((key: string) => {
      if (source[key] !== undefined) result[key] = source[key]
    })
  }
  const files: Object[] = []
  const folder = context.filesDir + '/files'
  if (fs.accessSync(folder)) {
    const metadata = preferences.getPreferencesSync(context, { name: 'mindgap_reader' })
    fs.listFileSync(folder).forEach((name: string) => {
      if (!FILE_NAME.test(name)) return
      const id = name.split('.')[0]
      const raw = metadata.getSync(id, '')
      if (typeof raw !== 'string' || !raw) return
      const item = JSON.parse(raw) as OldFile
      if (item.id === id && name === id + '.' + item.type) files.push(item)
    })
  }
  result['files'] = files
  return JSON.stringify(result)
}

interface OldFile { id: string; type: string }

export function serve(url: string, context: common.UIAbilityContext): WebResourceResponse {
  const response = new WebResourceResponse()
  const headers: Header[] = [
    { headerKey: 'Cache-Control', headerValue: 'no-store' },
    { headerKey: 'X-Content-Type-Options', headerValue: 'nosniff' },
    { headerKey: 'Content-Security-Policy',
      headerValue: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; frame-src 'self' about:; object-src 'none'; base-uri 'none'; form-action 'none'" }
  ]
  response.setResponseHeader(headers)
  try {
    const path = url.split('#')[0].split('?')[0]
    if (!path.startsWith(ORIGIN)) throw new Error('仅支持离线地址')
    const name = path.slice(ORIGIN.length) || 'index.html'
    if (!/^[A-Za-z0-9_./-]+$/.test(name) || name.includes('..') || name.startsWith('/')) {
      throw new Error('无效资源')
    }
    response.setResponseCode(200)
    response.setReasonMessage('OK')
    response.setResponseMimeType(contentType(name))
    response.setResponseEncoding('utf-8')
    if (name === 'upgrade/desk') {
      response.setResponseData(oldDesk(context))
    } else if (name.startsWith('upgrade/') && FILE_NAME.test(name.substring(8))) {
      const file = fs.openSync(context.filesDir + '/files/' + name.substring(8), fs.OpenMode.READ_ONLY)
      try { response.setResponseData(file.fd) }
      catch (err) { fs.closeSync(file); throw new Error('课件读取失败') }
    } else {
      const data = context.resourceManager.getRawFileContentSync('desk/' + name)
      response.setResponseData(data.buffer as ArrayBuffer)
    }
  } catch {
    response.setResponseCode(404)
    response.setReasonMessage('Not Found')
    response.setResponseMimeType('text/plain')
    response.setResponseData('资源不可用')
  }
  return response
}
