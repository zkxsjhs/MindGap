<!-- 专注主区域：大圆环计时、本轮任务和课程、常用时长、开始 / 暂停 / 结束。空格键开始或暂停。
     「全屏专注」只保留计时，减少干扰。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTimerView } from '../../composables/useTimerView'
import { useScheduleStore } from '../../stores/schedule'
import { useFilesStore } from '../../../courseware/stores/files'
import { toast } from '../../../shell/services/toast'
import TimerRing from './TimerRing.vue'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ courseId?: string; fileId?: string; title?: string }>()
const { timer, state, running, isBreak, progress, clock, label } = useTimerView(250)
const schedule = useScheduleStore()
const files = useFilesStore()
const task = ref(props.title ?? '')
const course = ref(props.courseId ?? '')
const stage = ref<HTMLElement>()
const fullscreen = ref(false)
const presets = [
  { focus: 25, rest: 5, label: '25 + 5' },
  { focus: 45, rest: 10, label: '45 + 10' },
  { focus: 60, rest: 10, label: '60 + 10' },
  { focus: 90, rest: 20, label: '90 + 20' },
]
const idle = computed(() => state.value.phase === 'idle')
const tone = computed(() =>
  idle.value
    ? 'idle'
    : state.value.phase === 'paused'
      ? 'paused'
      : isBreak.value
        ? 'break'
        : 'focus',
)
const focusing = computed(
  () =>
    state.value.phase === 'focusing' ||
    (state.value.phase === 'paused' && state.value.pausedPhase === 'focusing'),
)
const cycle = computed(() =>
  Array.from({ length: timer.settings.longBreakEvery }, (_, i) => i < state.value.completedInCycle),
)
const linkedFile = computed(() =>
  files.files.find((f) => f.id === (state.value.fileId || props.fileId)),
)
const mainLabel = computed(() =>
  running.value
    ? '暂停'
    : state.value.phase === 'paused'
      ? '继续'
      : idle.value
        ? '开始专注'
        : '开始休息',
)
watch(
  () => props.courseId,
  (id) => {
    if (id) course.value = id
  },
)
watch(
  () => props.title,
  (t) => {
    if (t) task.value = t
  },
)
async function main() {
  if (state.value.phase === 'paused') await timer.dispatch({ type: 'resume' })
  else if (running.value) await timer.dispatch({ type: 'pause' })
  else {
    const starting = idle.value
    const name = task.value.trim() || schedule.courseName(course.value) || '自主学习'
    await timer.dispatch({
      type: 'start',
      title: name,
      courseId: course.value || undefined,
      fileId: props.fileId,
    })
    if (starting) toast('专注开始：' + name)
  }
}
async function finish() {
  const before = timer.sessions.length
  await timer.dispatch({ type: 'finish' })
  toast(timer.sessions.length > before ? '本轮已结束并记录' : '不足 1 分钟，没有记录', {
    tone: timer.sessions.length > before ? 'success' : 'info',
  })
}
async function usePreset(focus: number, rest: number) {
  if (!idle.value) return
  await timer.saveSettings({ ...timer.settings, focusMinutes: focus, shortBreakMinutes: rest })
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await stage.value?.requestFullscreen()
  } catch {
    toast('浏览器不允许全屏，请检查设置')
  }
}
function onFullscreen() {
  fullscreen.value = document.fullscreenElement === stage.value
}
function onKey(event: KeyboardEvent) {
  if (event.code !== 'Space' || event.repeat) return
  const target = event.target as HTMLElement
  if (
    target.matches('input,textarea,select,button,[contenteditable]') ||
    document.querySelector('dialog[open]')
  )
    return
  event.preventDefault()
  void main()
}
onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.addEventListener('fullscreenchange', onFullscreen)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('fullscreenchange', onFullscreen)
})
</script>
<template>
  <section ref="stage" class="stage" :class="[tone, { fullscreen, beam: tone === 'focus' }]">
    <button
      class="btn ghost icon full"
      :aria-label="fullscreen ? '退出全屏' : '全屏专注'"
      :title="fullscreen ? '退出全屏' : '全屏专注'"
      @click="toggleFullscreen"
    >
      <StudyIcon :name="fullscreen ? 'shrink' : 'expand'" :size="18" />
    </button>
    <TimerRing
      :progress="progress"
      :size="fullscreen ? 420 : 280"
      :width="fullscreen ? 14 : 12"
      :tone="tone"
    >
      <span class="phase">{{ label }}</span>
      <strong class="num clock" role="timer" :aria-label="label + ' 剩余 ' + clock">
        {{ clock }}
      </strong>
      <span class="cycle" :aria-label="'本轮已完成 ' + state.completedInCycle + ' 个番茄'">
        <i v-for="(done, i) in cycle" :key="i" :class="{ done }" />
      </span>
    </TimerRing>

    <div class="controls">
      <template v-if="idle">
        <label class="field task-field">
          <span class="sr-only">这次要做什么</span>
          <input
            v-model="task"
            maxlength="60"
            placeholder="这次要做什么？例如：复习第三章链表"
            @keydown.enter="main"
          />
        </label>
        <div v-if="schedule.courses.length" class="courses" role="radiogroup" aria-label="关联课程">
          <button
            v-for="c in schedule.courses"
            :key="c.id"
            type="button"
            class="chip"
            role="radio"
            :aria-checked="course === c.id"
            :class="{ active: course === c.id }"
            @click="course = course === c.id ? '' : c.id"
          >
            <span class="dot" :style="{ background: c.color }" />
            {{ c.name }}
          </button>
        </div>
        <div class="presets" role="group" aria-label="常用时长">
          <button
            v-for="p in presets"
            :key="p.label"
            type="button"
            class="chip"
            :aria-pressed="
              timer.settings.focusMinutes === p.focus && timer.settings.shortBreakMinutes === p.rest
            "
            @click="usePreset(p.focus, p.rest)"
          >
            <span class="num">{{ p.label }}</span>
          </button>
        </div>
      </template>
      <div v-else class="now-task">
        <b>{{ isBreak ? '休息一下，站起来活动活动' : state.title }}</b>
        <small v-if="!isBreak && (schedule.courseName(state.courseId) || linkedFile)">
          {{ schedule.courseName(state.courseId) }}
          <RouterLink
            v-if="linkedFile"
            :to="'/reader/' + linkedFile.id + '?page=' + linkedFile.lastPage"
          >
            回到课件
          </RouterLink>
        </small>
      </div>
      <div class="buttons">
        <button class="btn main" :class="running ? '' : 'primary'" @click="main">
          <StudyIcon :name="running ? 'pause' : 'play'" :size="18" />
          {{ mainLabel }}
        </button>
        <button v-if="focusing" class="btn" @click="finish">
          <StudyIcon name="stop" :size="16" />
          结束本轮
        </button>
        <button v-else-if="!idle" class="btn" @click="timer.dispatch({ type: 'skip' })">
          <StudyIcon name="skip" :size="16" />
          跳过休息
        </button>
      </div>
      <p class="hint key-hint">
        按
        <kbd>空格</kbd>
        开始或暂停
      </p>
    </div>
  </section>
</template>
<style scoped>
/* 专注舞台：表盘后面亮着一盏台灯；专注进行时，一段荧光笔黄的光沿舞台边缘绕行 */
.stage {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: clamp(1.25rem, 4vw, 3rem);
  padding: clamp(1.25rem, 3vw, 2.25rem);
  border-radius: var(--r-xl);
  border: 1px solid var(--line);
  background:
    radial-gradient(340px circle at 170px 50%, var(--lamp-soft), transparent 70%),
    linear-gradient(var(--grid-line) 1px, transparent 1px) 0 0 / 100% 24px,
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px) 0 0 / 24px 100%,
    var(--surface);
  box-shadow: var(--sheet-edge), var(--shadow-sheet);
}
.stage.focus {
  background:
    radial-gradient(360px circle at 170px 50%, var(--lamp), transparent 70%),
    linear-gradient(
      160deg,
      color-mix(in srgb, var(--marker-soft) 45%, transparent),
      transparent 60%
    ),
    var(--surface);
}
.stage.focus {
  --beam-a: var(--marker);
  --beam-b: var(--marker);
  --beam-speed: 6s;
}
.stage.break {
  background:
    radial-gradient(360px circle at 170px 50%, var(--pine-soft), transparent 70%), var(--surface);
}
.full {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
}
.phase {
  font-size: 0.9rem;
  color: var(--muted);
  font-weight: 600;
}
.clock {
  font-size: 4.4rem;
  line-height: 1;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.stage.focus .clock {
  text-shadow: 0 0 24px color-mix(in srgb, var(--marker) 55%, transparent);
}
.cycle {
  display: flex;
  gap: 6px;
  margin-top: 0.4rem;
}
.cycle i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
}
.cycle i.done {
  background: var(--marker);
  border-color: var(--marker);
  box-shadow: 0 0 8px var(--marker);
}
.controls {
  display: grid;
  gap: 0.9rem;
  max-width: 30rem;
}
.task-field input {
  font-size: 1.02rem;
  min-height: 46px;
}
.courses,
.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.now-task {
  display: grid;
  gap: 0.25rem;
}
.now-task b {
  font-size: 1.3rem;
  line-height: 1.35;
}
.now-task small {
  color: var(--muted);
  display: flex;
  gap: 0.75rem;
}
.buttons {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.main {
  flex-direction: row;
  min-height: 48px;
  padding: 0 1.5rem;
  font-size: 1rem;
}
.key-hint {
  margin: 0;
}
.stage.fullscreen {
  grid-template-columns: 1fr;
  justify-items: center;
  align-content: center;
  border: 0;
  border-radius: 0;
  min-height: 100vh;
  text-align: center;
}
.stage.fullscreen .controls {
  justify-items: center;
}
.stage.fullscreen .clock {
  font-size: 6.5rem;
}
.stage.fullscreen .courses,
.stage.fullscreen .presets,
.stage.fullscreen .key-hint {
  display: none;
}
@media (max-width: 760px) {
  .stage {
    grid-template-columns: 1fr;
    justify-items: center;
  }
  .controls {
    width: 100%;
  }
  .clock {
    font-size: 3.4rem;
  }
  .key-hint {
    display: none;
  }
}
</style>
