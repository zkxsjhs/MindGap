// 离线缓存：安装时缓存当前版本的完整资源集，缓存名包含站点路径，兼容同域多个 Pages 项目。
// 页面入口优先取网络上的最新版本，断网时才用缓存；静态资源优先用缓存。
// 换了新版本时，新的 worker 接管后会刷新已打开的页面，避免旧页面去加载已经不存在的旧文件。
// 缓存名形如 mindgap:<站点路径>:<版本>。同一站点路径下其他版本的缓存都已过期，包括产品改名前用旧名字建的。
const scopePart = ':' + self.registration.scope + ':'
const cacheName = 'mindgap' + scopePart + '__BUILD_VERSION__'
const files = __BUILD_FILES__
const resources = new Set(files.map((file) => new URL(file, self.registration.scope).href))
const entry = new URL('index.html', self.registration.scope).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  async function activate() {
    const names = await caches.keys()
    const stale = names.filter(
      (n) => n !== cacheName && n.slice(n.indexOf(':')).startsWith(scopePart),
    )
    await Promise.all(stale.map((n) => caches.delete(n)))
    await self.clients.claim()
    return stale.length > 0
  }
  event.waitUntil(
    activate().then((updated) => {
      // 这是一次版本更新：让已打开的页面重新载入新版本。
      // 不能等待页面载入完成，否则 worker 一直处于激活中，页面请求会互相等待。
      if (updated) reloadWindows()
    }),
  )
})

function reloadWindows() {
  self.clients.matchAll({ type: 'window' }).then((windows) => {
    for (const client of windows) client.navigate(client.url).catch(() => null)
  })
}

async function fromNetworkFirst(request) {
  const cache = await caches.open(cacheName)
  try {
    const response = await fetch(request)
    if (response.ok) return response
    throw new Error(String(response.status))
  } catch {
    return (await cache.match(entry, { ignoreVary: true })) || Response.error()
  }
}

async function fromCacheFirst(request, url) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(url, { ignoreVary: true })
  return hit || fetch(request)
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') {
    event.respondWith(fromNetworkFirst(request))
    return
  }
  // 这份清单只含本次构建的公开静态资源；跨域模式的模块请求也应命中预缓存。
  if (!resources.has(request.url)) return
  event.respondWith(fromCacheFirst(request, request.url))
})
