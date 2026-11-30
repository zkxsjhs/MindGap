// 换了新版本后，仍开着的旧页面可能去加载已被替换的文件，表现为点了按钮没反应。
// 遇到这种情况就刷新一次，载入新版本；十秒内只刷新一次，避免反复刷新。
import type { Router } from 'vue-router'

const KEY = 'mindgap:reloaded-at'
const chunkError =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i

function reloadOnce(target?: string) {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0)
    if (Date.now() - last < 10_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    /* 无法记录时照样刷新 */
  }
  if (target) history.replaceState(null, '', '#' + target)
  location.reload()
  return true
}

export function watchForUpdates(router: Router) {
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadOnce()) event.preventDefault()
  })
  router.onError((error, to) => {
    const message = error instanceof Error ? error.message : String(error)
    if (chunkError.test(message)) reloadOnce(to.fullPath)
  })
}
