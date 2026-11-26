<!-- 应用外壳：侧栏导航、顶栏（搜索、计时、AI 状态、外观）、手机底部导航，以及全局的 AI 助手、提示和确认框。 -->
<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTimerStore } from '../timeline/stores/timer'
import { useSettingsStore } from './stores/settings'
import { aiStatus, aiLabel } from '../notes-code-ai/ai/provider'
import { aiOpen, openAi } from '../notes-code-ai/services/aiBus'
import { setupTheme, cycleTheme, themeNames } from './services/theme'
import { toast } from './services/toast'
import { useTimerView } from '../timeline/composables/useTimerView'
import StudyIcon from './components/base/StudyIcon.vue'
import ToastHost from './components/base/ToastHost.vue'
import ConfirmHost from './components/base/ConfirmHost.vue'
const AiDrawer = defineAsyncComponent(() => import('../notes-code-ai/components/ai/AiDrawer.vue'))
const CommandPalette = defineAsyncComponent(() => import('./components/CommandPalette.vue'))

const route = useRoute()
const router = useRouter()
const timer = useTimerStore()
const settings = useSettingsStore()
const view = useTimerView(1000)
const palette = ref(false)
const navOpen = ref(false)
const aiMounted = ref(false)

const nav = [
  { to: '/', icon: 'home', label: '今日', short: '今日' },
  { to: '/schedule', icon: 'schedule', label: '课程表', short: '课表' },
  { to: '/focus', icon: 'focus', label: '专注', short: '专注' },
  { to: '/library', icon: 'library', label: '课件库', short: '课件' },
  { to: '/notes', icon: 'notes', label: '笔记', short: '笔记' },
  { to: '/snippets', icon: 'snippets', label: '代码库', short: '代码' },
]
const tabs = nav.filter((item) => item.to !== '/snippets')
function isActive(to: string) {
  if (to === '/') return route.path === '/'
  if (to === '/library' && route.path.startsWith('/reader')) return true
  return route.path === to || route.path.startsWith(to + '/')
}
const status = computed(() => aiStatus(settings.ai))
const statusText = computed(() => aiLabel(settings.ai))
const themeIcon = computed(() =>
  settings.theme === 'dark' ? 'moon' : settings.theme === 'light' ? 'sun' : 'monitor',
)
const immersive = computed(() => route.meta.immersive === true)

function aiEntry() {
  navOpen.value = false
  if (status.value === 'off') void router.push('/settings?section=ai')
  else openAi()
}
function toggleTheme() {
  toast('外观：' + cycleTheme())
}
function onKey(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    palette.value = !palette.value
  }
}
watch(aiOpen, (open) => {
  if (open) aiMounted.value = true
})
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
</script>
<template>
  <div class="shell" :class="{ immersive }">
    <aside class="sidebar" :class="{ open: navOpen }" aria-label="主导航">
      <RouterLink to="/" class="brand" aria-label="知台 首页">
        <img src="/icon.svg" alt="" width="34" height="34" />
        <span>
          <b>知台</b>
          <small>StudyDock</small>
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
          <StudyIcon :name="item.icon" />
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
        <button class="ai-card" :class="status" @click="aiEntry">
          <span class="ai-dot" />
          <span class="nav-label ai-text">
            <b>{{ status === 'off' ? '连接 AI' : 'AI 助手' }}</b>
            <small class="ellipsis">
              {{ status === 'off' ? '填入你的 API Key 即可使用' : statusText }}
            </small>
          </span>
        </button>
        <RouterLink
          to="/settings"
          class="nav-item"
          :class="{ active: isActive('/settings') }"
          title="设置"
        >
          <StudyIcon name="settings" />
          <span class="nav-label">设置</span>
        </RouterLink>
      </div>
    </aside>
    <div v-if="navOpen" class="nav-scrim" @click="navOpen = false" />

    <div class="main">
      <header class="topbar">
        <button class="btn ghost icon menu-btn" aria-label="打开导航" @click="navOpen = true">
          <StudyIcon name="menu" />
        </button>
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
      </header>
      <RouterView />
    </div>

    <nav class="tabbar" aria-label="快捷导航">
      <RouterLink
        v-for="item in tabs"
        :key="item.to"
        :to="item.to"
        :class="{ active: isActive(item.to) }"
      >
        <StudyIcon :name="item.icon" :size="21" />
        <span>{{ item.short }}</span>
      </RouterLink>
    </nav>

    <button
      v-if="!aiOpen && !immersive && !route.meta.noFab"
      class="ai-fab"
      :aria-label="status === 'off' ? '连接 AI 服务' : '打开 AI 助手'"
      @click="aiEntry"
    >
      <StudyIcon name="ai" :size="19" />
      <span>{{ status === 'off' ? '连接 AI' : '问 AI' }}</span>
    </button>

    <AiDrawer v-if="aiMounted" />
    <CommandPalette v-if="palette" @close="palette = false" />
    <ToastHost />
    <ConfirmHost />
  </div>
</template>
<style src="./styles/shell.css"></style>
