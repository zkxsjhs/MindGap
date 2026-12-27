<!-- 课程表单：一门课可以有多个上课时段；周次支持快捷选择，输入时实时显示解析结果和时间冲突。 -->
<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { detectConflicts, describeWeeks, parseWeeks } from '../../core/schedule'
import { coursePalette, nextCourseColor } from '../../core/colors'
import type { Course } from '../../../shell/types/models'
import { useScheduleStore } from '../../stores/schedule'
import { makeCourse, toSession, weekdays, type SessionDraft } from '../../core/courseValidation'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ course?: Course; cell?: { day: number; period: number } }>()
const emit = defineEmits<{ save: [course: Course]; cancel: [] }>()
const store = useScheduleStore()
const name = ref(props.course?.name ?? '')
const teacher = ref(props.course?.teacher ?? '')
const location = ref(props.course?.location ?? '')
const color = ref(props.course?.color ?? nextCourseColor(store.courses.map((c) => c.color)))
const submitted = ref(false)
const nameInput = ref<HTMLInputElement>()
const draftId = props.course?.id ?? crypto.randomUUID()
const total = computed(() => store.semester.totalWeeks)
const periods = computed(() => store.semester.periods)

function blank(day = 1, period = periods.value[0]?.index ?? 1): SessionDraft {
  // 默认连上两节，常见的「一大节」
  const next = periods.value.find((p) => p.index === period + 1)
  return {
    dayOfWeek: day,
    startPeriod: period,
    endPeriod: next ? next.index : period,
    weeksText: '1-' + total.value,
  }
}
const sessions = ref<SessionDraft[]>(
  props.course?.sessions.map((row) => ({ ...row, weeksText: describeWeeksText(row.weeks) })) ?? [
    blank(props.cell?.day, props.cell?.period),
  ],
)
// 周次数组转回可编辑的文字（1-16、1-15单 等）
function describeWeeksText(weeks: number[]) {
  return describeWeeks(weeks)
    .replace(/ 单周$/, '单')
    .replace(/ 双周$/, '双')
    .replace(/ 周$/, '')
    .replace(/, /g, ',')
}
const half = computed(() => Math.ceil(total.value / 2))
const presets = computed(() => [
  { label: '全部', text: '1-' + total.value },
  { label: '单周', text: '1-' + (total.value % 2 ? total.value : total.value - 1) + '单' },
  { label: '双周', text: '2-' + (total.value % 2 ? total.value - 1 : total.value) + '双' },
  { label: '前半学期', text: '1-' + half.value },
  { label: '后半学期', text: half.value + 1 + '-' + total.value },
])
function weeksInfo(text: string) {
  try {
    const weeks = parseWeeks(text)
    if (weeks.some((w) => w > total.value))
      return { error: '超出学期总周数（' + total.value + ' 周）' }
    return { text: '共 ' + weeks.length + ' 周：' + describeWeeks(weeks) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : '周次格式不对' }
  }
}
function periodLabel(index: number) {
  const p = periods.value.find((row) => row.index === index)
  return '第 ' + index + ' 节' + (p ? '（' + p.start + '）' : '')
}
function setStart(row: SessionDraft, value: number) {
  row.startPeriod = value
  if (row.endPeriod < value) row.endPeriod = value
}

function candidate() {
  const course = makeCourse(
    name.value,
    location.value,
    teacher.value,
    color.value,
    sessions.value.map((row, i) => {
      try {
        return toSession(row, store.semester)
      } catch (error) {
        throw new Error(
          (sessions.value.length > 1 ? '时段 ' + (i + 1) + '：' : '') +
            (error instanceof Error ? error.message : '请检查'),
        )
      }
    }),
    { id: draftId, createdAt: props.course?.createdAt ?? Date.now(), updatedAt: Date.now() },
  )
  const conflict = detectConflicts([
    ...store.courses.filter((item) => item.id !== course.id),
    course,
  ]).find((pair) => pair.left.id === course.id || pair.right.id === course.id)
  if (conflict) {
    const other = conflict.left.id === course.id ? conflict.right : conflict.left
    const weeks = conflict.weeks
    throw new Error(
      '和「' +
        other.name +
        '」时间重叠（第 ' +
        (weeks.length > 6 ? weeks.slice(0, 6).join('、') + ' 等' : weeks.join('、')) +
        ' 周）',
    )
  }
  return course
}
const error = computed(() => {
  try {
    candidate()
    return ''
  } catch (cause) {
    return cause instanceof Error ? cause.message : '请检查课程信息'
  }
})
function save() {
  submitted.value = true
  if (!error.value) emit('save', candidate())
  else if (!name.value.trim()) nameInput.value?.focus()
}
onMounted(() => void nextTick(() => nameInput.value?.focus()))
</script>
<template>
  <form class="course-form" novalidate @submit.prevent="save">
    <label class="field">
      <span>课程名称</span>
      <input
        ref="nameInput"
        v-model="name"
        maxlength="40"
        placeholder="例如：数据结构"
        :aria-invalid="submitted && !name.trim()"
      />
    </label>
    <div class="grid-2">
      <label class="field">
        <span>上课地点</span>
        <input v-model="location" maxlength="40" placeholder="例如：A301" />
      </label>
      <label class="field">
        <span>任课教师</span>
        <input v-model="teacher" maxlength="30" placeholder="选填" />
      </label>
    </div>
    <div class="field">
      <span>颜色</span>
      <div class="swatches" role="radiogroup" aria-label="课程颜色">
        <button
          v-for="c in coursePalette"
          :key="c"
          type="button"
          role="radio"
          :aria-checked="color.toLowerCase() === c"
          :aria-label="'颜色 ' + c"
          :style="{ background: c }"
          @click="color = c"
        >
          <StudyIcon v-if="color.toLowerCase() === c" name="check" :size="15" :stroke="2.6" />
        </button>
        <label class="custom" title="自定义颜色">
          <input v-model="color" type="color" aria-label="自定义颜色" />
        </label>
      </div>
    </div>

    <div class="sessions">
      <div class="sessions-head">
        <span class="field-label">上课时间</span>
        <button
          type="button"
          class="btn sm ghost"
          @click="sessions.push(blank(sessions.at(-1)?.dayOfWeek ?? 1))"
        >
          <StudyIcon name="plus" :size="15" />
          再加一个时段
        </button>
      </div>
      <fieldset v-for="(row, index) in sessions" :key="index" class="session">
        <legend class="sr-only">时段 {{ index + 1 }}</legend>
        <div class="days" role="radiogroup" aria-label="星期">
          <button
            v-for="(day, i) in weekdays"
            :key="day"
            type="button"
            role="radio"
            :aria-checked="row.dayOfWeek === i + 1"
            @click="row.dayOfWeek = i + 1"
          >
            {{ day.slice(1) }}
          </button>
        </div>
        <div class="range">
          <label class="field">
            <span class="sr-only">开始节次</span>
            <select
              :value="row.startPeriod"
              @change="setStart(row, Number(($event.target as HTMLSelectElement).value))"
            >
              <option v-for="p in periods" :key="p.index" :value="p.index">
                {{ periodLabel(p.index) }}
              </option>
            </select>
          </label>
          <span class="to">至</span>
          <label class="field">
            <span class="sr-only">结束节次</span>
            <select v-model.number="row.endPeriod">
              <option
                v-for="p in periods"
                :key="p.index"
                :value="p.index"
                :disabled="p.index < row.startPeriod"
              >
                第 {{ p.index }} 节（{{ p.end }} 下课）
              </option>
            </select>
          </label>
        </div>
        <div class="field">
          <span class="sr-only">周次</span>
          <div class="weeks">
            <input
              v-model="row.weeksText"
              placeholder="例如 1-16、1-15单、3,5,7"
              :aria-invalid="!!weeksInfo(row.weeksText).error"
            />
            <div class="toolbar">
              <button
                v-for="p in presets"
                :key="p.label"
                type="button"
                class="chip"
                :aria-pressed="row.weeksText.replace(/\s|周/g, '') === p.text"
                @click="row.weeksText = p.text"
              >
                {{ p.label }}
              </button>
            </div>
          </div>
          <span :class="weeksInfo(row.weeksText).error ? 'error-text' : 'hint'">
            {{ weeksInfo(row.weeksText).error || weeksInfo(row.weeksText).text }}
          </span>
        </div>
        <button
          v-if="sessions.length > 1"
          type="button"
          class="btn ghost icon sm remove"
          :aria-label="'删除时段 ' + (index + 1)"
          @click="sessions.splice(index, 1)"
        >
          <StudyIcon name="trash" :size="16" />
        </button>
      </fieldset>
    </div>

    <p v-if="error && (submitted || error.includes('重叠'))" role="alert">{{ error }}</p>
    <div class="toolbar actions">
      <button class="btn primary">{{ course ? '保存修改' : '添加课程' }}</button>
      <button type="button" class="btn" @click="emit('cancel')">取消</button>
    </div>
  </form>
</template>
<style scoped>
.course-form {
  display: grid;
  gap: 1rem;
}
.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  align-items: center;
}
.swatches button {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 0;
  display: grid;
  place-items: center;
  color: var(--on-color);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 10%, transparent);
}
.swatches button[aria-checked='true'] {
  box-shadow:
    0 0 0 2px var(--surface),
    0 0 0 4px currentColor;
  color: var(--on-color);
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
.custom input {
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
  overflow: hidden;
  border: 1px dashed var(--line-strong);
}
.sessions {
  display: grid;
  gap: 0.6rem;
}
.sessions-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.session {
  position: relative;
  display: grid;
  gap: 0.65rem;
  margin: 0;
  padding: 0.85rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface-2);
  min-width: 0;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 2.6rem));
  gap: 0.3rem;
}
.days button {
  min-height: 34px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  font-weight: 600;
  color: var(--ink-2);
}
.days button[aria-checked='true'] {
  background: var(--pine);
  border-color: var(--pine);
  color: var(--on-pine);
}
.range {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 0.5rem;
  align-items: center;
}
.to {
  color: var(--muted);
  font-size: 0.85rem;
}
.weeks {
  display: grid;
  gap: 0.45rem;
}
.weeks .chip {
  min-height: 28px;
  font-size: 0.8rem;
}
.remove {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
}
.session:has(.remove) .days {
  padding-right: 2.5rem;
}
.actions {
  padding-top: 0.25rem;
}
@media (max-width: 480px) {
  .days {
    grid-template-columns: repeat(7, 1fr);
  }
  .range {
    grid-template-columns: 1fr;
  }
  .to {
    display: none;
  }
}
</style>
