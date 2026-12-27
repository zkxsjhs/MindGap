<!-- 应用外壳：侧栏导航、顶栏（搜索、计时、外观、当前用户）、手机底部导航，以及全局提示和确认框。 -->
<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTimerStore } from '../timeline/stores/timer'
import { useSettingsStore } from './stores/settings'
import { setupTheme, cycleTheme, themeNames } from './services/theme'
import { toast } from './services/toast'
import { useTimerView } from '../timeline/composables/useTimerView'
import { useSpotlight } from './composables/useSpotlight'
import StudyIcon from './components/base/StudyIcon.vue'
import ToastHost from './components/base/ToastHost.vue'
import ConfirmHost from './components/base/ConfirmHost.vue'
import PopMenu from './components/base/PopMenu.vue'
import UserAvatar from './components/base/UserAvatar.vue'
import { currentUser, leaveUser, listUsers } from './services/users'
const CommandPalette = defineAsyncComponent(() => import('./components/CommandPalette.vue'))

const route = useRoute()
const router = useRouter()
const timer = useTimerStore()
const settings = useSettingsStore()
const view = useTimerView(1000)
useSpotlight()
const palette = ref(false)
const navOpen = ref(false)

// tone 是栏目色（见 tokens.css 的 --tone-*）：导航图标、页面标题贴纸和背景极光都按它取色
const nav = [
  { to: '/', icon: 'home', label: '今日', short: '今日', tone: 'today' },
  { to: '/schedule', icon: 'schedule', label: '课程表', short: '课表', tone: 'schedule' },
  { to: '/focus', icon: 'focus', label: '专注', short: '专注', tone: 'focus' },
  { to: '/library', icon: 'library', label: '课件库', short: '课件', tone: 'library' },
  { to: '/notes', icon: 'notes', label: '笔记', short: '笔记', tone: 'notes' },
  { to: '/snippets', icon: 'snippets', label: '代码库', short: '代码', tone: 'snippets' },
]
function isActive(to: string) {
  if (to === '/') return route.path === '/'
  if (to === '/library' && route.path.startsWith('/reader')) return true
  return route.path === to || route.path.startsWith(to + '/')
}
const section = computed(() => {
  if (route.path === '/') return 'today'
  return nav.find((item) => item.to !== '/' && isActive(item.to))?.tone ?? 'settings'
})
const themeIcon = computed(() =>
  settings.theme === 'dark' ? 'moon' : settings.theme === 'light' ? 'sun' : 'monitor',
)
const immersive = computed(() => route.meta.immersive === true)
const userCount = listUsers().length

function toggleTheme() {
  toast('外观：' + cycleTheme())
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && navOpen.value) {
    navOpen.value = false
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    palette.value = !palette.value
  }
}
watch(
  () => route.fullPath,
  () => {
    navOpen.value = false
  },
)
let tick: ReturnType<typeof setInterval>
function check() {
  void timer.dispatch({ type: 'tick' })
}
setupTheme()
onMounted(() => {
  check()
  tick = setInterval(check, 1000)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearInterval(tick)
  document.removeEventListener('visibilitychange', check)
  window.removeEventListener('keydown', onKey)
})
const logo = import.meta.env.BASE_URL + 'icon.svg'
</script>
<template>
  <div class="shell" :class="{ immersive }" :data-section="section">
    <div class="desk" aria-hidden="true"><div class="aurora" /></div>
    <aside
      id="desk-navigation"
      class="sidebar"
      :class="{ open: navOpen }"
      aria-label="主导航"
      @click="navOpen = false"
    >
      <RouterLink to="/" class="brand" aria-label="MindGap 首页">
        <img :src="logo" alt="" width="34" height="34" />
        <span>
          <b>MindGap</b>
          <small>学习书桌</small>
        </span>
      </RouterLink>
      <nav>
        <RouterLink
          v-for="item in nav"
          :key="item.to"
          :to="item.to"
          class="nav-item"
          :class="{ active: isActive(item.to) }"
          :aria-current="isActive(item.to) ? 'page' : undefined"
          :title="item.label"
        >
          <span class="nav-tile" :data-tone="item.tone">
            <StudyIcon :name="item.icon" :size="18" />
          </span>
          <span class="nav-label">{{ item.label }}</span>
          <span
            v-if="item.to === '/focus' && view.active.value"
            class="nav-badge num"
            :class="{ paused: !view.running.value }"
          >
            {{ view.clock.value }}
          </span>
        </RouterLink>
      </nav>
      <div class="side-foot">
        <RouterLink
          to="/settings"
          class="nav-item"
          :class="{ active: isActive('/settings') }"
          title="设置"
        >
          <span class="nav-tile" data-tone="settings">
            <StudyIcon name="settings" :size="18" />
          </span>
          <span class="nav-label">设置</span>
        </RouterLink>
      </div>
    </aside>
    <div v-if="navOpen" class="nav-scrim" @click="navOpen = false" />

    <div class="main">
      <header class="topbar">
        <button
          class="btn ghost icon menu-btn"
          aria-label="打开导航"
          aria-controls="desk-navigation"
          :aria-expanded="navOpen"
          @click="navOpen = !navOpen"
        >
          <StudyIcon name="menu" />
        </button>
        <RouterLink v-if="!view.active.value" to="/" class="mobile-brand" aria-label="MindGap 首页">
          <img :src="logo" alt="" width="28" height="28" />
          <b>MindGap</b>
        </RouterLink>
        <button class="search-trigger" @click="palette = true">
          <StudyIcon name="search" :size="17" />
          <span>搜索或跳转</span>
          <kbd>Ctrl K</kbd>
        </button>
        <div class="spacer" />
        <RouterLink
          v-if="view.active.value"
          to="/focus"
          class="timer-chip"
          :class="{ paused: !view.running.value, rest: view.isBreak.value }"
          :aria-label="view.label.value + ' ' + view.clock.value"
        >
          <span class="pulse" />
          <span class="num">{{ view.clock.value }}</span>
          <span class="chip-label">{{ view.label.value }}</span>
        </RouterLink>
        <button
          class="btn ghost icon"
          :title="'外观：' + themeNames[settings.theme]"
          :aria-label="'切换外观，当前' + themeNames[settings.theme]"
          @click="toggleTheme"
        >
          <StudyIcon :name="themeIcon" />
        </button>
        <button class="btn ghost icon mobile-search" aria-label="搜索" @click="palette = true">
          <StudyIcon name="search" />
        </button>
        <RouterLink to="/settings" class="btn ghost icon mobile-settings" aria-label="设置">
          <StudyIcon name="settings" />
        </RouterLink>
        <PopMenu v-if="currentUser" width="15rem">
          <template #trigger="{ toggle, open }">
            <button
              class="user-chip"
              aria-haspopup="menu"
              :aria-expanded="open"
              :aria-label="'当前用户：' + currentUser.name"
              @click="toggle"
            >
              <UserAvatar :name="currentUser.name" :tone="currentUser.tone" :size="30" />
              <span class="user-name ellipsis">{{ currentUser.name }}</span>
            </button>
          </template>
          <div class="menu-user">
            <UserAvatar :name="currentUser.name" :tone="currentUser.tone" :size="38" />
            <span>
              <b class="ellipsis">{{ currentUser.name }}</b>
              <small>
                {{ userCount > 1 ? '本机共 ' + userCount + ' 个用户' : '只有你一个用户' }}
              </small>
            </span>
          </div>
          <button role="menuitem" @click="router.push('/settings?section=user')">
            <StudyIcon name="user" :size="16" />
            用户设置
          </button>
          <button role="menuitem" @click="leaveUser()">
            <StudyIcon name="swap" :size="16" />
            切换用户
          </button>
        </PopMenu>
      </header>
      <RouterView />
    </div>

    <nav class="tabbar" aria-label="快捷导航">
      <RouterLink
        v-for="item in nav"
        :key="item.to"
        :to="item.to"
        :class="{ active: isActive(item.to) }"
        :data-tone="item.tone"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <StudyIcon :name="item.icon" :size="21" />
        <span>{{ item.short }}</span>
      </RouterLink>
    </nav>

    <CommandPalette v-if="palette" @close="palette = false" />
    <ToastHost />
    <ConfirmHost />
  </div>
</template>
<style src="./styles/shell.css"></style>
