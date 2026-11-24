<!-- 一门课程可以有多个上课时段，提交时同时核对节次、周次和占用冲突。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { detectConflicts } from '../../core/schedule'
import type { Course } from '../../types/models'
import { useScheduleStore } from '../../stores/schedule'
import { makeCourse, toSession, weekdays, type SessionDraft } from '../../core/validate/course'
const props = defineProps<{ course?: Course }>()
const emit = defineEmits<{ save: [course: Course]; cancel: [] }>()
const store = useScheduleStore()
const name = ref(props.course?.name ?? '')
const teacher = ref(props.course?.teacher ?? '')
const location = ref(props.course?.location ?? '')
const color = ref(props.course?.color ?? '#54856b')
const dirty = ref(false)
const draftId = props.course?.id ?? crypto.randomUUID()
function blank(): SessionDraft {
  return {
    dayOfWeek: 1,
    startPeriod: store.semester.periods[0].index,
    endPeriod: store.semester.periods[0].index,
    weeksText: '1-' + store.semester.totalWeeks,
  }
}
const sessions = ref<SessionDraft[]>(
  props.course?.sessions.map((row) => ({ ...row, weeksText: row.weeks.join(',') })) ?? [blank()],
)
function candidate() {
  const course = makeCourse(
    name.value,
    location.value,
    teacher.value,
    color.value,
    sessions.value.map((row) => toSession(row, store.semester)),
    { id: draftId, createdAt: props.course?.createdAt ?? Date.now(), updatedAt: Date.now() },
  )
  const conflicts = detectConflicts([
    ...store.courses.filter((item) => item.id !== course.id),
    course,
  ])
  const conflict = conflicts.find(
    (pair) => pair.left.id === course.id || pair.right.id === course.id,
  )
  if (conflict)
    throw new Error(
      '上课时间重叠：' +
        conflict.left.name +
        '、' +
        conflict.right.name +
        '（第 ' +
        conflict.weeks.join('、') +
        ' 周）',
    )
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
  dirty.value = true
  if (!error.value) emit('save', candidate())
}
</script>
<template>
  <form class="form" @submit.prevent="save" @input="dirty = true">
    <label>
      课程名称
      <input v-model="name" maxlength="80" placeholder="例如：数据结构" />
    </label>
    <div class="pair">
      <label>
        上课地点
        <input v-model="location" placeholder="例如：A301" />
      </label>
      <label>
        任课教师
        <input v-model="teacher" />
      </label>
      <label>
        课程颜色
        <input v-model="color" type="color" />
      </label>
    </div>
    <fieldset v-for="(session, index) in sessions" :key="index">
      <legend>时段 {{ index + 1 }}</legend>
      <div class="pair">
        <label>
          星期
          <select v-model.number="session.dayOfWeek">
            <option v-for="(day, i) in weekdays" :key="day" :value="i + 1">{{ day }}</option>
          </select>
        </label>
        <label>
          开始节
          <select v-model.number="session.startPeriod">
            <option
              v-for="period in store.semester.periods"
              :key="period.index"
              :value="period.index"
            >
              第 {{ period.index }} 节
            </option>
          </select>
        </label>
        <label>
          结束节
          <select v-model.number="session.endPeriod">
            <option
              v-for="period in store.semester.periods"
              :key="period.index"
              :value="period.index"
            >
              第 {{ period.index }} 节
            </option>
          </select>
        </label>
      </div>
      <label>
        周次
        <input v-model="session.weeksText" placeholder="1-16、1-15单 或 2-16双" />
      </label>
      <button
        v-if="sessions.length > 1"
        class="btn"
        type="button"
        @click="sessions.splice(index, 1)"
      >
        移除时段
      </button>
    </fieldset>
    <button class="btn" type="button" @click="sessions.push(blank())">＋ 增加时段</button>
    <p v-if="dirty && error" role="alert">{{ error }}</p>
    <div class="toolbar">
      <button class="btn primary">保存课程</button>
      <button type="button" class="btn" @click="emit('cancel')">取消</button>
    </div>
  </form>
</template>
<style scoped>
.form,
.form label,
fieldset {
  display: grid;
  gap: 0.45rem;
}
.form {
  gap: 0.9rem;
}
.pair {
  display: flex;
  gap: 0.7rem;
  flex-wrap: wrap;
}
.pair label {
  flex: 1 1 6rem;
  min-width: 0;
}
fieldset {
  min-width: 0;
  border: 1px solid #d7ded4;
  border-radius: 8px;
}
</style>
