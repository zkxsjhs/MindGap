// hash 片段由浏览器在本地解析，静态服务器无需配置页面重写。各页面按需加载。
import { createRouter, createWebHashHistory } from 'vue-router'
const routes = [
  {
    path: '/',
    meta: { title: '今日' },
    component: () => import('../../timeline/views/HomeView.vue'),
  },
  {
    path: '/schedule',
    meta: { title: '课程表' },
    component: () => import('../../timeline/views/ScheduleView.vue'),
  },
  {
    path: '/focus',
    meta: { title: '专注' },
    component: () => import('../../timeline/views/FocusView.vue'),
  },
  {
    path: '/library',
    meta: { title: '课件库' },
    component: () => import('../../courseware/views/LibraryView.vue'),
  },
  {
    path: '/reader/:fileId',
    meta: { title: '阅读课件', immersive: true },
    component: () => import('../../courseware/views/ReaderView.vue'),
  },
  {
    // id 为 new 时新建笔记；可带 ?fileId=&page= 生成课件页锚点
    path: '/notes/:id?',
    // 笔记和代码库页面自带 AI 按钮，不显示右下角的悬浮按钮，免得挡住编辑区
    meta: { title: '笔记', noFab: true },
    component: () => import('../../notes-code-ai/views/NotesView.vue'),
  },
  {
    path: '/snippets/:id?',
    meta: { title: '代码库', noFab: true },
    component: () => import('../../notes-code-ai/views/SnippetsView.vue'),
  },
  {
    path: '/settings',
    meta: { title: '设置' },
    component: () => import('../views/SettingsView.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    meta: { title: '页面不存在' },
    component: () => import('../views/NotFoundView.vue'),
  },
]
export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    // 同一页面内切换列表项（如笔记、代码片段）时保持滚动位置
    return to.path.split('/')[1] === from.path.split('/')[1] ? false : { top: 0 }
  },
})
router.afterEach((to) => {
  document.title = String(to.meta.title) + ' · 知台 StudyDock'
})
