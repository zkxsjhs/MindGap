<!-- 课程主页：上课时间、这门课的课件、笔记、代码片段和累计专注，以及常用操作。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { Course } from '../../../shell/types/models'
import { useScheduleStore } from '../../stores/schedule'
import { useFilesStore } from '../../../courseware/stores/files'
import { useNotesStore } from '../../../notes-code-ai/stores/notes'
import { useSnippetsStore } from '../../../notes-code-ai/stores/snippets'
import { useTimerStore } from '../../stores/timer'
import { describeWeeks } from '../../core/schedule'
import { weekdays } from '../../core/courseValidation'
import { formatMinutes } from '../../core/stats'
import { toast } from '../../../shell/services/toast'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ course: Course }>()
const emit = defineEmits<{ edit: []; remove: []; close: [] }>()
const router = useRouter()
const schedule = useScheduleStore()
const files = useFilesStore()
const notes = useNotesStore()
const snippets = useSnippetsStore()
const timer = useTimerStore()

const related = computed(() => ({
  files: files.files.filter((f) => f.courseId === props.course.id),
  notes: notes.notes.filter((n) => n.courseId === props.course.id),
  snippets: snippets.snippets.filter((s) => s.courseId === props.course.id),
  minutes: Math.round(
    timer.sessions
      .filter((s) => s.courseId === props.course.id)
      .reduce((sum, s) => sum + s.actualSeconds, 0) / 60,
  ),
}))
function time(index: number, end = false) {
  const p = schedule.semester.periods.find((row) => row.index === index)
  return (end ? p?.end : p?.start) ?? ''
}
function go(to: string) {
  emit('close')
  void router.push(to)
}
function focus() {
  if (timer.timerState.phase !== 'idle') {
    go('/focus')
    return
  }
  void timer.dispatch({ type: 'start', title: props.course.name, courseId: props.course.id })
  toast('开始专注：' + props.course.name, { tone: 'success' })
  go('/focus')
}
</script>
<template>
  <div class="detail" :style="{ '--c': course.color }">
    <div class="hero">
      <span class="swatch" />
      <div>
        <h3>{{ course.name }}</h3>
        <p class="muted small">
          {{
            [course.teacher, course.location].filter(Boolean).join('　') || '还没有填写教师和地点'
          }}
        </p>
      </div>
    </div>
    <ul class="times">
      <li v-for="(s, i) in course.sessions" :key="i">
        <b>{{ weekdays[s.dayOfWeek - 1] }}</b>
        <span class="num">
          第 {{ s.startPeriod }}–{{ s.endPeriod }} 节　{{ time(s.startPeriod) }}–{{
            time(s.endPeriod, true)
          }}
        </span>
        <span class="muted">{{ describeWeeks(s.weeks) }}</span>
      </li>
    </ul>
    <div class="stats">
      <button @click="go('/library?course=' + course.id)">
        <b class="num">{{ related.files.length }}</b>
        <span>份课件</span>
      </button>
      <button @click="go('/notes?course=' + course.id)">
        <b class="num">{{ related.notes.length }}</b>
        <span>条笔记</span>
      </button>
      <button @click="go('/snippets?course=' + course.id)">
        <b class="num">{{ related.snippets.length }}</b>
        <span>个代码片段</span>
      </button>
      <div>
        <b class="num">{{ formatMinutes(related.minutes) }}</b>
        <span>累计专注</span>
      </div>
    </div>
    <div v-if="related.files.length" class="files">
      <RouterLink
        v-for="f in related.files.slice(0, 4)"
        :key="f.id"
        :to="'/reader/' + f.id + '?page=' + f.lastPage"
        class="file"
        @click="emit('close')"
      >
        <StudyIcon name="library" :size="16" />
        <span class="ellipsis">{{ f.name }}</span>
      </RouterLink>
    </div>
    <div class="toolbar actions">
      <button class="btn primary" @click="focus">
        <StudyIcon name="play" :size="15" />
        为这门课专注
      </button>
      <button class="btn" @click="go('/notes/new?course=' + course.id)">
        <StudyIcon name="notes" :size="16" />
        写笔记
      </button>
      <button class="btn" @click="emit('edit')">
        <StudyIcon name="edit" :size="16" />
        编辑
      </button>
      <button class="btn ghost danger" @click="emit('remove')">
        <StudyIcon name="trash" :size="16" />
        删除
      </button>
    </div>
  </div>
</template>
<style scoped>
.detail {
  display: grid;
  gap: 1rem;
}
.hero {
  display: flex;
  gap: 0.85rem;
  align-items: center;
}
.swatch {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--c) 18%, var(--surface));
  box-shadow: inset 4px 0 0 var(--c);
}
.hero h3 {
  font-size: 1.15rem;
}
.times {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.35rem;
}
.times li {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.85rem;
  padding: 0.5rem 0.7rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
  font-size: 0.9rem;
}
.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
}
.stats > * {
  display: grid;
  gap: 0.1rem;
  padding: 0.65rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  text-align: left;
}
.stats button:hover {
  border-color: var(--pine);
}
.stats b {
  font-size: 1.2rem;
}
.stats span {
  font-size: 0.78rem;
  color: var(--muted);
}
.files {
  display: grid;
  gap: 0.25rem;
}
.file {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.5rem;
  border-radius: 8px;
  color: var(--ink-2);
  min-width: 0;
}
.file:hover {
  background: var(--surface-2);
  text-decoration: none;
}
@media (max-width: 520px) {
  .stats {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
