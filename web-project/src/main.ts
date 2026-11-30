// 先把改名前保存的数据搬到现在的名字下，再确定当前本机用户：还没选就显示选择用户的页面；
// 选好后注册全局状态、持久化和路由，再挂载应用。
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './shell/App.vue'
import UserGate from './shell/views/UserGate.vue'
import { router } from './shell/router'
import { persist } from './shell/plugins/persist'
import { findUser, finishAdoption, startUser } from './shell/services/users'
import { watchForUpdates } from './shell/services/updates'
import { moveLegacyData } from './shell/services/legacyNames'
import { adoptUnassignedFiles } from './courseware/services/fileStore'
import './shell/styles/base.css'

watchForUpdates(router)
await moveLegacyData().catch(() => undefined)
const userId = startUser()
if (!userId) {
  createApp(UserGate).mount('#app')
} else {
  // 第一个用户接管了之前保存的数据：先把课件搬进他自己的课件库
  if (findUser(userId)?.adoptFiles) {
    await adoptUnassignedFiles().catch(() => undefined)
    finishAdoption(userId)
  }
  const app = createApp(App)
  app.use(createPinia().use(persist))
  app.use(router)
  app.mount('#app')
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {
    /* 离线安装失败时仍可在线使用。 */
  })
}
