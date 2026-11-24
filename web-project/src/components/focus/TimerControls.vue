<!-- 倒计时用 endAt 减当前时间，切换标签页或电脑休眠后仍可恢复。 -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useTimerStore } from '../../stores/timer'
import { useScheduleStore } from '../../stores/schedule'
import { toast } from '../../services/toast'
const props = defineProps<{ courseId?: string; fileId?: string }>()
const timer = useTimerStore()
const schedule = useScheduleStore()
const title = ref('')
const course = ref(props.courseId ?? '')
const now = ref(Date.now())
let interval: ReturnType<typeof setInterval> | undefined
const state = computed(() => timer.timerState)
const isRunning = computed(() => state.value.endAt > 0 && state.value.phase !== 'paused')
const phaseNames: Record<string, string> = {
  idle: '准备专注',
  focusing: '专注中',
  paused: '已暂停',
  shortBreak: '短休息',
  longBreak: '长休息',
}
const milliseconds = computed(() => {
  if (state.value.phase === 'idle') return timer.settings.focusMinutes * 60_000
  return isRunning.value ? Math.max(0, state.value.endAt - now.value) : state.value.remainingMs
})
const clock = computed(() => {
  const seconds = Math.ceil(milliseconds.value / 1000)
  return [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
})
const total = computed(() => {
  const phase = state.value.phase === 'paused' ? state.value.pausedPhase : state.value.phase
  const minutes =
    phase === 'shortBreak'
      ? timer.settings.shortBreakMinutes
      : phase === 'longBreak'
        ? timer.settings.longBreakMinutes
        : timer.settings.focusMinutes
  return minutes * 60000
})
const progress = computed(
  () => Math.min(100, Math.max(0, 100 - (milliseconds.value / total.value) * 100)) + '%',
)
function update() {
  now.value = Date.now()
  timer.dispatch({ type: 'tick' }, now.value)
}
function mainAction() {
  now.value = Date.now()
  if (state.value.phase === 'paused') timer.dispatch({ type: 'resume' })
  else if (isRunning.value) timer.dispatch({ type: 'pause' })
  else
    timer.dispatch({
      type: 'start',
      title: title.value.trim() || '自主学习',
      courseId: course.value || undefined,
      fileId: props.fileId,
    })
}
async function finish() {
  const previous = timer.sessions.length
  await timer.dispatch({ type: 'finish' })
  toast(timer.sessions.length > previous ? '本轮专注已记录' : '本轮不足一分钟，已结束计时')
}
onMounted(() => {
  update()
  interval = setInterval(update, 500)
})
onUnmounted(() => clearInterval(interval))
</script>
<template>
  <section class="panel timer-panel">
    <div class="ring" :style="{ '--progress': progress }">
      <div>
        <small>{{ phaseNames[state.phase] }}</small>
        <strong role="timer">{{ clock }}</strong>
        <span>第 {{ state.completedInCycle + 1 }} 个番茄</span>
      </div>
    </div>
    <div class="controls">
      <template v-if="state.phase === 'idle'">
        <label>
          专注任务
          <input v-model="title" placeholder="自主学习" maxlength="80" />
        </label>
        <label>
          关联课程
          <select v-model="course">
            <option value="">自主学习</option>
            <option v-for="item in schedule.courses" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </label>
      </template>
      <h2 v-else>{{ state.title || '自主学习' }}</h2>
      <div class="toolbar">
        <button class="btn primary" @click="mainAction">
          {{
            state.phase === 'paused'
              ? '继续'
              : isRunning
                ? '暂停'
                : state.phase === 'idle'
                  ? '开始专注'
                  : '开始休息'
          }}
        </button>
        <button
          v-if="
            state.phase === 'focusing' ||
            (state.phase === 'paused' && state.pausedPhase === 'focusing')
          "
          class="btn"
          @click="finish"
        >
          提前结束
        </button>
        <button
          v-else-if="state.phase !== 'idle'"
          class="btn"
          @click="timer.dispatch({ type: 'skip' })"
        >
          跳过休息
        </button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.timer-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: clamp(1rem, 4vw, 4rem);
  padding: clamp(1rem, 4vw, 3rem);
}
.ring {
  width: clamp(10rem, 25vw, 14rem);
  aspect-ratio: 1;
  border-radius: 50%;
  background: conic-gradient(#367155 var(--progress), #d9e6d9 0);
  display: grid;
  place-items: center;
  padding: 0.55rem;
}
.ring div {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: #fafbf6;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.3rem;
}
.ring strong {
  font-size: clamp(2rem, 4vw, 3.2rem);
  font-variant-numeric: tabular-nums;
  color: #214e3d;
}
.ring span,
.ring small {
  color: #566757;
}
.controls {
  display: grid;
  gap: 0.9rem;
  max-width: 24rem;
  flex: 1 1 13rem;
}
.controls label {
  display: grid;
  gap: 0.3rem;
}
</style>
