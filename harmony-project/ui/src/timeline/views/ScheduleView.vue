<!-- 课程表：所有课程都由用户自己创建。点空白格子即可在对应时间添加课程；也可以粘贴文字批量导入。
     地址 ?add=1 打开添加表单，?course=id 打开课程主页。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getWeekIndex, describeWeeks } from '../core/schedule'
import { addDays } from '../core/scheduleDates'
import { weekdays } from '../core/courseValidation'
import { useScheduleStore } from '../stores/schedule'
import { useNow } from '../composables/useNow'
import type { Course, SemesterConfig } from '../../shell/types/models'
import { toast, toastUndo } from '../../shell/services/toast'
import { confirmDialog } from '../../shell/services/confirm'
import BaseModal from '../../shell/components/base/BaseModal.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import TimetableGrid from '../components/schedule/TimetableGrid.vue'
import CourseForm from '../components/schedule/CourseForm.vue'
import CourseDetail from '../components/schedule/CourseDetail.vue'
import SemesterForm from '../components/schedule/SemesterForm.vue'
import ScheduleExport from '../components/schedule/ScheduleExport.vue'
import ImportPreview from '../components/schedule/ImportPreview.vue'

const route = useRoute()
const router = useRouter()
const store = useScheduleStore()
const now = useNow(60_000)
const current = computed(() => getWeekIndex(now.value, store.semester.startDate))
const clampWeek = (w: number) => Math.max(1, Math.min(store.semester.totalWeeks, w))
const week = ref(clampWeek(current.value))
const mode = ref<'week' | 'day'>(window.matchMedia('(max-width: 760px)').matches ? 'day' : 'week')
const startDay = computed(() => {
  const day = Number(route.query.day)
  return Number.isInteger(day) && day > 0 && day < 8 ? day : undefined
})
const modal = ref<'course' | 'detail' | 'semester' | 'import' | 'export' | ''>('')
const editing = ref<Course>()
const slot = ref<{ day: number; period: number }>()

const range = computed(() => {
  const start = addDays(store.semester.startDate, (week.value - 1) * 7)
  const end = addDays(start, 6)
  const fmt = (d: string) => Number(d.slice(5, 7)) + '月' + Number(d.slice(8, 10)) + '日'
  return fmt(start) + ' – ' + fmt(end)
})
const weekNote = computed(() => {
  if (current.value < 1) return '学期还没开始'
  if (current.value > store.semester.totalWeeks) return '学期已经结束'
  if (week.value === current.value) return '本周'
  return week.value > current.value
    ? week.value - current.value + ' 周后'
    : current.value - week.value + ' 周前'
})
const titles = computed(() => ({
  course: editing.value ? '编辑课程' : '添加课程',
  detail: editing.value?.name ?? '课程',
  semester: '学期设置',
  import: '从文字导入课程',
  export: '导出课表',
}))
const descriptions: Record<string, string> = {
  semester: '开学日期决定「第几周」，作息时间决定每一节课的上下课时间。',
  export: '导出整个学期的课表，或者当前这一周的图片。',
}
function summary(course: Course) {
  return course.sessions
    .map((s) => weekdays[s.dayOfWeek - 1] + ' ' + s.startPeriod + '–' + s.endPeriod + ' 节')
    .join('、')
}

function openCreate(at?: { day: number; period: number }) {
  editing.value = undefined
  slot.value = at
  modal.value = 'course'
}
function openDetail(course: Course) {
  editing.value = course
  modal.value = 'detail'
}
function close() {
  modal.value = ''
  slot.value = undefined
  if (route.query.add || route.query.course || route.query.setup)
    void router.replace({ path: '/schedule' })
}
function save(course: Course) {
  const isNew = !store.courses.some((c) => c.id === course.id)
  store.saveCourse(course)
  close()
  toast(isNew ? '已添加「' + course.name + '」' : '已保存「' + course.name + '」', {
    tone: 'success',
  })
}
async function remove() {
  const course = editing.value
  if (!course) return
  const ok = await confirmDialog({
    title: '删除「' + course.name + '」？',
    message:
      '这门课的所有上课时段会从课表移除。关联的课件、笔记和代码片段会保留，只是不再关联这门课。',
    confirmText: '删除课程',
    danger: true,
  })
  if (!ok) return
  const removed = store.removeCourse(course.id)
  close()
  if (removed)
    toastUndo('已删除「' + course.name + '」', () =>
      store.restoreCourse(removed.course, removed.index),
    )
}
function saveSemester(value: SemesterConfig) {
  store.saveSemester(value)
  week.value = clampWeek(getWeekIndex(Date.now(), value.startDate))
  close()
  toast('学期设置已保存', { tone: 'success' })
}
function importCourses(courses: Course[]) {
  courses.forEach((course) => store.saveCourse(course))
  close()
  toast('已导入 ' + courses.length + ' 门课程', { tone: 'success' })
}
function applyQuery() {
  if (startDay.value) {
    week.value = clampWeek(current.value)
    mode.value = 'day'
  }
  if (route.query.add) openCreate()
  if (route.query.setup) modal.value = 'semester'
  const id = route.query.course
  const found = typeof id === 'string' ? store.courses.find((c) => c.id === id) : undefined
  if (found) openDetail(found)
}
watch(() => route.query, applyQuery)
watch(
  () => store.semester.totalWeeks,
  () => (week.value = clampWeek(week.value)),
)
function onKey(event: KeyboardEvent) {
  if (
    modal.value ||
    (event.target as HTMLElement).matches('input,textarea,select,[contenteditable]')
  )
    return
  if (event.key === 'ArrowLeft' && week.value > 1) week.value--
  else if (event.key === 'ArrowRight' && week.value < store.semester.totalWeeks) week.value++
}
onMounted(() => {
  applyQuery()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
<template>
  <main class="page schedule">
    <header class="page-head">
      <div>
        <h1>课程表</h1>
        <p class="sub">
          <template v-if="store.courses.length">本学期 {{ store.courses.length }} 门课</template>
          <template v-else>点空白时段就能添加课程</template>
        </p>
      </div>
      <div class="toolbar">
        <button class="btn" @click="modal = 'import'">
          <StudyIcon name="upload" :size="16" />
          文字导入
        </button>
        <button class="btn" @click="modal = 'export'">
          <StudyIcon name="download" :size="16" />
          导出
        </button>
        <button class="btn" @click="modal = 'semester'">
          <StudyIcon name="settings" :size="16" />
          学期设置
        </button>
        <button class="btn primary" @click="openCreate()">
          <StudyIcon name="plus" :size="16" />
          添加课程
        </button>
      </div>
    </header>

    <section v-if="!store.configured" class="setup">
      <span class="mark"><StudyIcon name="schedule" :size="22" /></span>
      <div>
        <h2>确认本学期的作息</h2>
        <p>暂按本周一开学，每天 {{ store.semester.periods.length }} 节。</p>
      </div>
      <button class="btn primary" @click="modal = 'semester'">设置学期</button>
    </section>

    <div class="week-bar">
      <div class="week-nav">
        <button class="btn icon" :disabled="week <= 1" aria-label="上一周" @click="week--">
          <StudyIcon name="chevron-left" :size="18" />
        </button>
        <label class="week-select">
          <span class="sr-only">选择周次</span>
          <select v-model.number="week">
            <option v-for="n in store.semester.totalWeeks" :key="n" :value="n">
              第 {{ n }} 周
            </option>
          </select>
        </label>
        <button
          class="btn icon"
          :disabled="week >= store.semester.totalWeeks"
          aria-label="下一周"
          @click="week++"
        >
          <StudyIcon name="chevron-right" :size="18" />
        </button>
        <span class="range">{{ range }}</span>
        <span class="badge" :class="{ marker: week === current }">{{ weekNote }}</span>
        <button
          v-if="current >= 1 && current <= store.semester.totalWeeks && week !== current"
          class="btn sm ghost"
          @click="week = current"
        >
          回到本周
        </button>
      </div>
      <div class="seg view-seg" role="group" aria-label="视图">
        <button :aria-pressed="mode === 'week'" @click="mode = 'week'">周视图</button>
        <button :aria-pressed="mode === 'day'" @click="mode = 'day'">日视图</button>
      </div>
    </div>

    <TimetableGrid
      :week="week"
      :mode="mode"
      :now="now"
      :start-day="startDay"
      @select="openDetail"
      @create="openCreate"
    />

    <section class="course-list">
      <div class="card-head">
        <h2>本学期课程</h2>
        <span class="small muted">共 {{ store.courses.length }} 门</span>
      </div>
      <div v-if="store.courses.length" class="courses">
        <button
          v-for="course in store.courses"
          :key="course.id"
          class="course"
          :style="{ '--c': course.color }"
          @click="openDetail(course)"
        >
          <span class="dot" :style="{ background: course.color }" />
          <span class="info">
            <b>{{ course.name }}</b>
            <small>{{ summary(course) }}</small>
            <small class="muted">
              {{
                [course.location, course.teacher].filter(Boolean).join('　') ||
                describeWeeks(course.sessions[0]?.weeks ?? [])
              }}
            </small>
          </span>
          <StudyIcon name="chevron-right" :size="16" />
        </button>
      </div>
      <div v-else class="empty">
        <span class="empty-icon"><StudyIcon name="schedule" :size="24" /></span>
        <h3>课表是空的</h3>
        <p>点空白时段排课，也可以从教务系统复制课表文字批量导入。</p>
        <div class="toolbar">
          <button class="btn primary" @click="openCreate()">添加课程</button>
          <button class="btn" @click="modal = 'import'">从文字导入</button>
        </div>
      </div>
    </section>

    <BaseModal
      v-if="modal"
      :title="titles[modal]"
      :description="descriptions[modal]"
      :size="modal === 'semester' || modal === 'import' ? 'lg' : 'md'"
      @close="close"
    >
      <CourseForm
        v-if="modal === 'course'"
        :course="editing"
        :cell="slot"
        @save="save"
        @cancel="close"
      />
      <CourseDetail
        v-else-if="modal === 'detail' && editing"
        :course="editing"
        @edit="modal = 'course'"
        @remove="remove"
        @close="close"
      />
      <SemesterForm v-else-if="modal === 'semester'" @save="saveSemester" @cancel="close" />
      <ImportPreview v-else-if="modal === 'import'" @save="importCourses" />
      <ScheduleExport v-else-if="modal === 'export'" :week="week" />
    </BaseModal>
  </main>
</template>
<style scoped>
.setup {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
  padding: 1rem 1.15rem;
  border-radius: var(--r-lg);
  background: var(--marker-soft);
  border: 1px solid color-mix(in srgb, var(--marker) 55%, transparent);
}
.setup .mark {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--marker);
  color: var(--on-marker);
  flex-shrink: 0;
}
.setup h2 {
  font-size: 1rem;
}
.setup p {
  font-size: 0.88rem;
  color: var(--ink-2);
}
.setup > div {
  flex: 1;
}
.week-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 0.85rem;
}
.week-nav {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}
.week-select select {
  width: auto;
  font-weight: 650;
  font-family: var(--font-num);
}
.range {
  color: var(--ink-2);
  font-size: 0.9rem;
  margin: 0 0.25rem;
}
.course-list {
  margin-top: 1.5rem;
}
.courses {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
  gap: 0.6rem;
}
.course {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0.85rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  text-align: left;
  color: var(--muted);
}
.course:hover {
  border-color: var(--c);
}
.course .dot {
  width: 10px;
  height: 36px;
  border-radius: 4px;
}
.info {
  display: grid;
  flex: 1;
  min-width: 0;
  line-height: 1.4;
}
.info b {
  color: var(--ink);
}
.info small {
  font-size: 0.8rem;
  color: var(--ink-2);
}
.info small.muted {
  color: var(--muted);
}
@media (max-width: 760px) {
  .page-head {
    gap: 0.8rem;
    margin-bottom: 0.8rem;
  }
  .page-head .toolbar {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    width: 100%;
    gap: 0.4rem;
  }
  .page-head .toolbar .btn {
    padding: 0.45rem 0.1rem;
    gap: 0.25rem;
    font-size: 0.82rem;
    flex-direction: column;
    white-space: nowrap;
  }
  .page-head .toolbar svg {
    color: var(--tone-schedule);
    width: 19px;
    height: 19px;
  }
  .page-head .primary svg {
    color: inherit;
  }
  .week-bar {
    display: grid;
    position: relative;
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    margin-bottom: 0.6rem;
  }
  .week-nav {
    display: grid;
    grid-template-columns: auto auto auto minmax(0, 1fr);
    gap: 0.35rem;
    align-items: center;
  }
  .range {
    grid-column: 1 / 4;
    padding-left: 0.2rem;
    font-size: 0.82rem;
    margin: 0;
  }
  .week-select select {
    font-size: 0.89rem;
    padding-left: 0.45rem;
    padding-right: 1.75rem;
  }
  .week-nav .badge {
    grid-column: 4;
    grid-row: 2;
    justify-self: end;
    margin-block: 0.22rem;
  }
  .week-nav .badge:has(+ button) {
    display: none;
  }
  .week-nav .ghost {
    justify-self: end;
    padding-inline: 0.25rem;
    font-size: 0.8rem;
  }
  .view-seg {
    position: absolute;
    right: 0;
    top: 0;
  }
  .view-seg button {
    padding: 0.4rem 0.55rem;
    min-height: 33px;
    font-size: 0.8rem;
  }
  .setup {
    gap: 0.55rem;
    padding: 0.85rem;
  }
  .setup .mark {
    display: none;
  }
  .setup .btn {
    padding-inline: 0.7rem;
    font-size: 0.85rem;
  }
  .setup h2 {
    font-size: 0.95rem;
  }
  .setup p {
    font-size: 0.78rem;
  }
}
@media (max-width: 360px) {
  .week-nav .btn.icon {
    width: 31px;
  }
  .view-seg button {
    padding-inline: 0.32rem;
  }
}
</style>
