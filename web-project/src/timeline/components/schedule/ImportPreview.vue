<!-- 文本导入：每行一门课，先解析成可编辑的预览；所有行都通过校验后才一起写入课表。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { parseTimetableText, detectConflicts } from '../../core/schedule'
import { useScheduleStore } from '../../stores/schedule'
import { makeCourse, toSession, weekdays } from '../../core/courseValidation'
import { nextCourseColor } from '../../core/colors'
import { openAi } from '../../../notes-code-ai/services/aiBus'
import type { Course } from '../../../shell/types/models'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ initialText?: string }>()
const emit = defineEmits<{ save: [courses: Course[]] }>()
const store = useScheduleStore()
const text = ref(props.initialText ?? '')
const rows = ref<ReturnType<typeof parseTimetableText>>(parseTimetableText(text.value))
const error = ref('')
const empty = computed(() => text.value.trim().length === 0)
const example = '数据结构 周二 3-4节 1-16周 A301 张老师\n离散数学 周四 1-2节 1-15单 B204'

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
    const used = store.courses.map((c) => c.color)
    // 同名的多行（同一门课的不同时段）合并成一门课程
    const merged = new Map<string, Course>()
    rows.value.forEach((row, index) => {
      try {
        const session = toSession(row, store.semester)
        const key = row.name.trim()
        const existing = merged.get(key)
        if (existing) {
          existing.sessions.push(session)
          return
        }
        const now = Date.now()
        const color = nextCourseColor(used)
        used.push(color)
        merged.set(
          key,
          makeCourse(row.name, row.location, row.teacher, color, [session], {
            id: crypto.randomUUID(),
            createdAt: now,
            updatedAt: now,
          }),
        )
      } catch (cause) {
        throw new Error(
          '第 ' + (index + 1) + ' 行：' + (cause instanceof Error ? cause.message : '请检查输入'),
        )
      }
    })
    const courses = [...merged.values()]
    const ids = new Set(courses.map((course) => course.id))
    const pair = detectConflicts([...store.courses, ...courses]).find(
      (item) => ids.has(item.left.id) || ids.has(item.right.id),
    )
    if (pair)
      throw new Error(
        '时间冲突：「' + pair.left.name + '」和「' + pair.right.name + '」，请调整后再导入',
      )
    if (courses.length) emit('save', courses)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '导入失败，请重试'
  }
}
function ask() {
  openAi('parseTimetable', 'schedule', { text: text.value }, true)
}
</script>
<template>
  <div class="import">
    <label class="field">
      <span>粘贴课表文字，每行一门课</span>
      <textarea v-model="text" rows="5" :placeholder="example" @input="resetPreview"></textarea>
      <span class="hint">
        格式：课程名 星期 节次 周次 地点 教师。从教务系统复制的杂乱文字可以交给 AI 整理。
      </span>
    </label>
    <div class="toolbar">
      <button class="btn" :disabled="empty" @click="preview">解析并预览</button>
      <button v-if="initialText === undefined" class="btn ghost" :disabled="empty" @click="ask">
        <StudyIcon name="ai" :size="16" />
        让 AI 整理
      </button>
      <button
        v-if="empty && initialText === undefined"
        class="link-btn small"
        @click="text = example"
      >
        填入示例
      </button>
    </div>
    <div v-for="(row, i) in rows" :key="i" class="row-card" :class="{ warn: row.error }">
      <div class="raw">
        <span class="num">{{ i + 1 }}</span>
        <code>{{ row.raw }}</code>
        <span v-if="row.error" class="badge warning">需要核对</span>
      </div>
      <div class="fields">
        <label class="field">
          <span>课程</span>
          <input v-model="row.name" />
        </label>
        <label class="field">
          <span>星期</span>
          <select v-model.number="row.dayOfWeek">
            <option :value="0">请选择</option>
            <option v-for="(day, n) in weekdays" :key="day" :value="n + 1">{{ day }}</option>
          </select>
        </label>
        <label class="field">
          <span>开始节</span>
          <input v-model.number="row.startPeriod" type="number" min="1" />
        </label>
        <label class="field">
          <span>结束节</span>
          <input v-model.number="row.endPeriod" type="number" min="1" />
        </label>
        <label class="field">
          <span>周次</span>
          <input v-model="row.weeksText" />
        </label>
        <label class="field">
          <span>地点</span>
          <input v-model="row.location" />
        </label>
        <label class="field">
          <span>教师</span>
          <input v-model="row.teacher" />
        </label>
      </div>
      <button class="btn ghost sm" @click="rows.splice(i, 1)">忽略这一行</button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="rows.length" class="btn primary" @click="save">
      确认导入 {{ rows.length }} 行
    </button>
  </div>
</template>
<style scoped>
.import {
  display: grid;
  gap: 0.85rem;
}
.row-card {
  display: grid;
  gap: 0.6rem;
  padding: 0.8rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface-2);
}
.row-card.warn {
  border-color: color-mix(in srgb, var(--warning) 45%, var(--line));
}
.raw {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
.raw code {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 0.82rem;
  color: var(--ink-2);
}
.raw .num {
  color: var(--muted);
  font-weight: 650;
}
.fields {
  display: grid;
  gap: 0.5rem;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.5rem), 1fr));
}
.fields input,
.fields select {
  min-height: 36px !important;
  padding: 0.3rem 0.5rem !important;
}
.row-card > .btn {
  justify-self: start;
}
</style>
