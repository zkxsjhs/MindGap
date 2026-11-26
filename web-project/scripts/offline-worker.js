// 安装时缓存当前版本的完整资源集。缓存名包含站点路径，兼容同域多个 Pages 项目。
const cachePrefix = 'studydock:' + self.registration.scope + ':'
const cacheName = cachePrefix + '__BUILD_VERSION__'
const files = __BUILD_FILES__
const resources = new Set(files.map((file) => new URL(file, self.registration.scope).href))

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
    await Promise.all(
      names
        .filter((n) => n.startsWith(cachePrefix) && n !== cacheName)
        .map((n) => caches.delete(n)),
    )
    await self.clients.claim()
  }
  event.waitUntil(activate())
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const url =
    request.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : request.url
  if (!resources.has(url)) return
  // 这份清单只含本次构建的公开静态资源；跨域模式的模块请求也应命中预缓存。
  event.respondWith(
    caches.open(cacheName).then(async (cache) => {
      const hit = await cache.match(url, { ignoreVary: true })
      return hit || fetch(request)
    }),
  )
})
