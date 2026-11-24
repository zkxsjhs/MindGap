<!-- 原文保留在预览中。所有行都通过校验以后才一起写入课表。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { parseTimetableText, detectConflicts } from '../../core/schedule'
import { useScheduleStore } from '../../stores/schedule'
import { makeCourse, toSession, weekdays } from '../../core/validate/course'
import type { Course } from '../../types/models'
const props = defineProps<{ initialText?: string }>()
const emit = defineEmits<{ save: [courses: Course[]] }>()
const store = useScheduleStore()
const text = ref(props.initialText ?? '')
const rows = ref<ReturnType<typeof parseTimetableText>>(parseTimetableText(text.value))
const error = ref('')
const changed = computed(() => text.value.trim().length === 0)
function preview() {
  rows.value = parseTimetableText(text.value)
  error.value = rows.value.length ? '' : '请至少输入一行课程信息'
}
function resetPreview() {
  rows.value = []
  error.value = ''
}
function save() {
  try {
    const courses = rows.value.map((row, index) => {
      try {
        const now = Date.now()
        return makeCourse(
          row.name,
          row.location,
          row.teacher,
          '#54856b',
          [toSession(row, store.semester)],
          { id: crypto.randomUUID(), createdAt: now, updatedAt: now },
        )
      } catch (cause) {
        throw new Error(
          '第 ' + (index + 1) + ' 行：' + (cause instanceof Error ? cause.message : '请检查输入'),
        )
      }
    })
    const ids = new Set(courses.map((course) => course.id))
    const pair = detectConflicts([...store.courses, ...courses]).find(
      (item) => ids.has(item.left.id) || ids.has(item.right.id),
    )
    if (pair) throw new Error('请调整冲突的时段：' + pair.left.name + '、' + pair.right.name)
    if (courses.length) emit('save', courses)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '导入失败，请重试'
  }
}
function ask() {
  window.dispatchEvent(
    new CustomEvent('study-ai', {
      detail: { task: 'parseTimetable', kind: 'schedule', payload: { text: text.value } },
    }),
  )
}
</script>
<template>
  <div class="form">
    <label>
      每行一门课
      <textarea
        v-model="text"
        rows="4"
        placeholder="数据结构 周二 3-4节 1-16周 A301 张三"
        @input="resetPreview"
      ></textarea>
    </label>
    <div class="toolbar">
      <button class="btn" :disabled="changed" @click="preview">解析并预览</button>
      <button v-if="initialText === undefined" class="btn" :disabled="changed" @click="ask">
        AI 解析
      </button>
    </div>
    <fieldset v-for="(row, i) in rows" :key="i">
      <legend>第 {{ i + 1 }} 行</legend>
      <p>{{ row.raw }}</p>
      <small v-if="row.error">这行需要手动核对。</small>
      <div class="fields">
        <label>
          课程
          <input v-model="row.name" />
        </label>
        <label>
          星期
          <select v-model.number="row.dayOfWeek">
            <option :value="0">请选择</option>
            <option v-for="(day, n) in weekdays" :key="day" :value="n + 1">{{ day }}</option>
          </select>
        </label>
        <label>
          开始节
          <input v-model.number="row.startPeriod" type="number" min="1" />
        </label>
        <label>
          结束节
          <input v-model.number="row.endPeriod" type="number" min="1" />
        </label>
        <label>
          周次
          <input v-model="row.weeksText" />
        </label>
        <label>
          地点
          <input v-model="row.location" />
        </label>
        <label>
          教师
          <input v-model="row.teacher" />
        </label>
      </div>
      <button class="btn" @click="rows.splice(i, 1)">忽略此行</button>
    </fieldset>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="rows.length" class="btn primary" @click="save">
      确认导入 {{ rows.length }} 行
    </button>
  </div>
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
fieldset {
  min-width: 0;
}
fieldset p {
  overflow-wrap: anywhere;
}
.fields {
  display: grid;
  gap: 0.6rem;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
}
</style>
