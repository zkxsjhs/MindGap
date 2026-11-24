<!-- 首页番茄卡直接操作共享状态，专注详情页可以调整时长与查看记录。 -->
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useTimerStore } from '../../stores/timer'
import StudyIcon from '../base/StudyIcon.vue'
const timer = useTimerStore(),
  now = ref(Date.now())
const state = computed(() => timer.timerState)
const seconds = computed(() =>
  Math.ceil(
    (state.value.phase === 'idle'
      ? timer.settings.focusMinutes * 60000
      : state.value.endAt
        ? Math.max(0, state.value.endAt - now.value)
        : state.value.remainingMs) / 1000,
  ),
)
const display = computed(
  () =>
    String(Math.floor(seconds.value / 60)).padStart(2, '0') +
    ':' +
    String(seconds.value % 60).padStart(2, '0'),
)
const running = computed(() => state.value.endAt > 0 && state.value.phase !== 'paused')
function action() {
  timer.dispatch({
    type: state.value.phase === 'paused' ? 'resume' : running.value ? 'pause' : 'start',
    title: state.value.title || '自主学习',
  })
}
let handle: ReturnType<typeof setInterval>
onMounted(() => {
  handle = setInterval(() => {
    now.value = Date.now()
  }, 500)
})
onBeforeUnmount(() => clearInterval(handle))
</script>
<template>
  <section class="focus-card">
    <header>
      <span>
        <StudyIcon name="focus" :size="17" />
        番茄专注
      </span>
      <RouterLink to="/focus" aria-label="专注设置与统计">
        <StudyIcon name="arrow" :size="17" />
      </RouterLink>
    </header>
    <div class="clock">{{ display }}</div>
    <p>
      {{
        state.phase === 'idle'
          ? '准备开始本轮专注'
          : state.phase === 'paused'
            ? '已暂停'
            : state.phase === 'focusing'
              ? state.title
              : '休息时间'
      }}
    </p>
    <button @click="action">
      <StudyIcon :name="running ? 'pause' : 'play'" :size="15" />
      {{
        running
          ? '暂停'
          : state.phase === 'paused'
            ? '继续计时'
            : state.phase === 'idle'
              ? '开始专注'
              : '开始休息'
      }}
    </button>
  </section>
</template>
<style scoped>
.focus-card {
  background: #f3e6cb;
  border: 1px solid #e1d1ae;
  border-radius: var(--radius);
  padding: 1.35rem 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #4c3c26;
}
.focus-card header,
.focus-card header span,
.focus-card button {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}
.focus-card header {
  justify-content: space-between;
  font-weight: 650;
}
.focus-card header a {
  display: grid;
  place-items: center;
  color: #645339;
  width: 32px;
  height: 32px;
}
.clock {
  font-size: clamp(2.7rem, 4.6vw, 4.4rem);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  letter-spacing: -0.06em;
  line-height: 1;
  margin: 0.9rem 0 0.4rem;
}
.focus-card p {
  font-size: 0.84rem;
  color: #67583e;
}
.focus-card button {
  align-self: flex-start;
  border: 1px solid #c2ab80;
  background: #fffaeb;
  border-radius: 8px;
  padding: 8px 14px;
  min-height: 40px;
}
</style>
