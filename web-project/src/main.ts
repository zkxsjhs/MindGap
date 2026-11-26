// 注册全局状态、持久化和路由，然后挂载应用。
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './shell/App.vue'
import { router } from './shell/router'
import { persist } from './shell/plugins/persist'
import './shell/styles/base.css'
const app = createApp(App)
app.use(createPinia().use(persist))
app.use(router)
app.mount('#app')
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {
    /* 离线安装失败时仍可在线使用。 */
  })
}
