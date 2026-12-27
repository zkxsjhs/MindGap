// 启动本机书桌，在创建第一个用户前接收旧版学习记录。
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './shell/App.vue'
import UserGate from './shell/views/UserGate.vue'
import { router } from './shell/router'
import { persist } from './shell/plugins/persist'
import { findUser, finishAdoption, startUser } from './shell/services/users'
import { adoptUnassignedFiles } from './courseware/services/fileStore'
import { connectDesk } from './native'
import { importPreviousDesk } from './upgrade'
import { toast } from './shell/services/toast'
import './shell/styles/base.css'

await importPreviousDesk().catch(() => {
  toast('未能迁入旧版数据，原文件仍保存在本机。', { tone: 'warning' })
})
const userId = startUser()
if (!userId) {
  createApp(UserGate).mount('#app')
} else {
  if (findUser(userId)?.adoptFiles) {
    try {
      await adoptUnassignedFiles()
      finishAdoption(userId)
    } catch {
      toast('旧课件尚未全部迁入，重新打开书桌时会重试。', { tone: 'warning' })
    }
  }
  const app = createApp(App)
  app.use(createPinia().use(persist))
  app.use(router)
  app.mount('#app')
}
connectDesk(!!userId)
