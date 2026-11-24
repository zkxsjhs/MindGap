// hash 片段由浏览器在本地解析，静态服务器无需配置页面重写。
import { createRouter, createWebHashHistory } from 'vue-router'
const routes = [
  {
    path: '/',
    name: 'home',
    meta: { title: '今日书桌' },
    component: () => import('../views/HomeView.vue'),
  },
  {
    path: '/schedule',
    meta: { title: '课程表' },
    component: () => import('../views/ScheduleView.vue'),
  },
  {
    path: '/library',
    meta: { title: '课件库' },
    component: () => import('../views/LibraryView.vue'),
  },
  {
    path: '/reader/:fileId',
    meta: { title: '课件阅读' },
    component: () => import('../views/ReaderView.vue'),
  },
  {
    path: '/focus',
    meta: { title: '专注空间' },
    component: () => import('../views/FocusView.vue'),
  },
  { path: '/notes', meta: { title: '笔记区' }, component: () => import('../views/NotesView.vue') },
  {
    path: '/snippets',
    meta: { title: '代码库' },
    component: () => import('../views/SnippetsView.vue'),
  },
  {
    path: '/settings',
    meta: { title: '设置' },
    component: () => import('../views/SettingsView.vue'),
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, saved) {
    return saved ?? (to.path === from.path ? false : { top: 0 })
  },
})
router.afterEach((to) => {
  document.title = String(to.meta.title) + ' · 知台 StudyDock'
})
