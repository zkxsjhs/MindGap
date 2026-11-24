<!-- 壳层跨页面保留导航、专注计时和助手，业务页按路由加载。 -->
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useTimerStore } from './stores/timer'
import { announcement } from './services/toast'
import StudyIcon from './components/base/StudyIcon.vue'
import type { AiPayload } from './core/ai-context'
import type { Task } from './ai/prompts'
const AiPanel = defineAsyncComponent(() => import('./components/ai/AiPanel.vue'))
const items = [
  ['/', 'home', '今日书桌', '首页'],
  ['/schedule', 'schedule', '课程表', '课表'],
  ['/library', 'library', '课件库', '课件'],
  ['/notes', 'notes', '笔记区', '笔记'],
  ['/snippets', 'snippets', '代码库', '代码'],
  ['/focus', 'focus', '专注空间', '专注'],
]
const route = useRoute(),
  timer = useTimerStore()
const ai = ref<{ task: Task; kind: string; payload: AiPayload }>()
function open(event?: Event) {
  ai.value = (event as CustomEvent<typeof ai.value>)?.detail ?? {
    task: 'chat',
    kind: 'chat',
    payload: {},
  }
}
let tick: ReturnType<typeof setInterval>
function check() {
  timer.dispatch({ type: 'tick' })
}
onMounted(() => {
  check()
  tick = setInterval(check, 1000)
  window.addEventListener('study-ai', open)
  document.addEventListener('visibilitychange', check)
})
onBeforeUnmount(() => {
  clearInterval(tick)
  window.removeEventListener('study-ai', open)
  document.removeEventListener('visibilitychange', check)
})
</script>
<template>
  <div class="shell">
    <aside class="sidebar">
      <RouterLink to="/" class="brand">
        <img src="/icon.svg" alt="" />
        <span>
          <b>知台</b>
          <small>StudyDock</small>
        </span>
      </RouterLink>
      <nav aria-label="主导航">
        <RouterLink
          v-for="i in items"
          :key="i[0]"
          :to="i[0]"
          :title="i[2]"
          :aria-label="i[2]"
          :class="{ related: i[0] === '/library' && route.path.startsWith('/reader/') }"
        >
          <StudyIcon :name="i[1]" />
          <span>{{ i[2] }}</span>
        </RouterLink>
      </nav>
      <div class="side-bottom">
        <RouterLink to="/settings" aria-label="设置">
          <StudyIcon name="settings" />
          <span>设置</span>
        </RouterLink>
        <div class="local-status">
          <i />
          本地学习空间
        </div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <span class="crumb">
          <StudyIcon name="home" :size="16" />
          我的工作台
          <b>/</b>
          {{ route.meta.title }}
        </span>
        <span class="tools">
          <RouterLink v-if="timer.timerState.phase !== 'idle'" to="/focus" class="timer-link">
            <StudyIcon name="clock" :size="15" />
            {{ timer.timerState.phase === 'paused' ? '计时已暂停' : '查看计时' }}
          </RouterLink>
          <RouterLink to="/settings" class="icon-btn" aria-label="打开设置">
            <StudyIcon name="settings" />
          </RouterLink>
        </span>
      </header>
      <RouterView />
    </div>
    <nav class="tabs" aria-label="手机导航">
      <RouterLink v-for="i in items.slice(0, 5)" :key="i[0]" :to="i[0]">
        <StudyIcon :name="i[1]" />
        {{ i[3] }}
      </RouterLink>
    </nav>
    <button class="ai-fab" @click="open()">
      <StudyIcon name="ai" />
      <span>问 AI</span>
    </button>
    <div class="toast" role="status" aria-live="polite">{{ announcement }}</div>
    <AiPanel
      v-if="ai"
      :initial="ai.task"
      :kind="ai.kind"
      :payload="ai.payload"
      @close="ai = undefined"
    />
  </div>
</template>
