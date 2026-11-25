// 仅向本机提供 web-project/dist 的公开资源；Vue 的页面切换使用 hash 路由。
// /__studydock/ 下是本机 AI 转发，让浏览器不受模型服务跨域限制。
import { createServer } from 'node:http'
import { realpath, stat, open } from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { web, autoOpen, portFor } from './options.mjs'
import { createAiProxy } from '../web-project/server/aiProxy.mjs'

const aiProxy = createAiProxy()

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf'
}

function publicPath(url) {
  const decoded = decodeURIComponent(url.split('?')[0])
  if (!decoded.startsWith('/') || /[\\:\x00-\x1f]/.test(decoded)) throw new Error('path')
  const parts = decoded.split('/').filter(Boolean)
  if (parts.some(part => part.startsWith('.') || /[. ]$/.test(part))) throw new Error('path')
  return parts.length ? parts.join(path.sep) : 'index.html'
}

async function send(root, req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  let publicFile
  try { publicFile = publicPath(req.url) }
  catch { res.writeHead(400).end(); return }
  const file = await realpath(path.join(root, publicFile))
  const relative = path.relative(root, file)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('path')
  const info = await stat(file)
  if (!info.isFile()) throw new Error('file')
  const handle = await open(file)
  const headers = {
    'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  }
  if (req.method === 'HEAD') {
    await handle.close()
    res.writeHead(200, headers).end()
    return
  }
  const stream = handle.createReadStream()
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  res.writeHead(200, headers)
  stream.pipe(res)
}

async function main() {
  const port = portFor(4188)
  const address = 'http://127.0.0.1:' + port
  const dist = await realpath(path.join(web, 'dist'))
  await stat(path.join(dist, 'index.html'))
  const server = createServer((req, res) => {
    if (req.headers.host !== '127.0.0.1:' + port && req.headers.host !== 'localhost:' + port) {
      res.writeHead(403).end()
      return
    }
    if ((req.url || '').startsWith('/__studydock/')) {
      aiProxy(req, res).catch(() => {
        if (res.headersSent) res.destroy()
        else res.writeHead(500).end()
      })
      return
    }
    send(dist, req, res).catch(() => {
      if (res.headersSent) res.destroy()
      else res.writeHead(404).end()
    })
  })
  server.on('error', error => {
    process.stderr.write(error.code === 'EADDRINUSE'
      ? '端口已占用。请关闭原预览窗口，或设置 STUDYDOCK_PORT 后重试。\n'
      : '预览启动失败：' + error.message + '\n')
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write('知台预览已启动：' + address + '/\n保持窗口开启，按 Ctrl+C 停止。\n')
    if (autoOpen && process.platform === 'win32') {
      const opener = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address + '/'], {detached:true, stdio:'ignore', windowsHide:true})
      opener.on('error', () => process.stderr.write('请手动打开上方网址。\n'))
      opener.unref()
    }
  })
}
main().catch(error => {
  process.stderr.write('无法预览，请检查项目是否完整解压：' + error.message + '\n')
  process.exitCode = 1
})
