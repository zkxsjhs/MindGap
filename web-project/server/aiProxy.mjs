// 本机 AI 转发：浏览器直连很多模型服务会被跨域（CORS）拦截，这里由本机 Node 代为转发。
// 只在 127.0.0.1 上提供，供「1-启动MindGap」和「2-开发模式」共用；密钥只经过本机内存，不落盘、不打印。
import { Readable } from 'node:stream'

const PREFIX = '/__mindgap/'
const MAX_BODY = 2 * 1024 * 1024
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

// 只允许 HTTPS，或本机的 HTTP 服务（例如 Ollama）。
export function proxyTarget(value) {
  try {
    const url = new URL(String(value || ''))
    const local = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)
    if ((url.protocol !== 'https:' && !local) || url.username || url.password) return ''
    if (url.search || url.hash) return ''
    return (url.origin + url.pathname).replace(/\/+$/, '')
  } catch {
    return ''
  }
}

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('请求内容过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

// 同源校验：其他网站不能借用本机代理。浏览器跨域请求会带 Origin，且自定义请求头会触发预检，这里不响应预检。
function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  try {
    return new URL(origin).host === req.headers.host
  } catch {
    return false
  }
}

export function createAiProxy() {
  return async function aiProxy(req, res, next) {
    const path = (req.url || '').split('?')[0]
    if (!path.startsWith(PREFIX)) {
      if (next) next()
      else json(res, 404, { error: 'not found' })
      return
    }
    if (path === PREFIX + 'ping') {
      json(res, 200, { ok: true, app: 'mindgap' })
      return
    }
    const op = path.slice((PREFIX + 'ai/').length)
    const routes = { chat: ['POST', '/chat/completions'], models: ['GET', '/models'] }
    if (!path.startsWith(PREFIX + 'ai/') || !routes[op]) {
      json(res, 404, { error: { message: '未知的本机代理地址' } })
      return
    }
    if (req.method !== routes[op][0]) {
      json(res, 405, { error: { message: '请求方法不正确' } })
      return
    }
    if (req.headers['x-mindgap'] !== '1' || !sameOrigin(req)) {
      json(res, 403, { error: { message: '只接受 MindGap 页面发出的请求' } })
      return
    }
    const target = proxyTarget(req.headers['x-mindgap-target'])
    if (!target) {
      json(res, 400, {
        error: { message: '服务地址需要是 https:// 开头，或本机的 http://localhost' },
      })
      return
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 90_000)
    res.on('close', () => controller.abort())
    try {
      const body = op === 'chat' ? await readBody(req) : undefined
      const headers = { Accept: req.headers.accept || 'application/json' }
      if (req.headers.authorization) headers.Authorization = req.headers.authorization
      if (body) headers['Content-Type'] = 'application/json'
      const upstream = await fetch(target + routes[op][1], {
        method: routes[op][0],
        headers,
        body,
        signal: controller.signal,
        redirect: 'error',
      })
      res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') || 'application/json',
        'Cache-Control': 'no-store',
        'X-MindGap-Via': 'local-proxy',
      })
      if (!upstream.body) {
        res.end()
        return
      }
      Readable.fromWeb(upstream.body)
        .on('error', () => res.destroy())
        .pipe(res)
    } catch (error) {
      if (res.headersSent) {
        res.destroy()
        return
      }
      const aborted = controller.signal.aborted
      json(res, aborted ? 504 : 502, {
        error: {
          message: aborted
            ? '模型服务长时间没有响应，请稍后重试'
            : '本机无法连接到模型服务：' +
              (error instanceof Error ? error.message : '网络错误') +
              '。请检查网络和服务地址。',
        },
      })
    } finally {
      clearTimeout(timeout)
    }
  }
}
