<!-- 学期设置：开学日期、总周数和作息时间。作息时间可以套用模板、按规则生成，也可以逐节增删修改。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useScheduleStore } from '../../stores/schedule'
import { addDays, dateKey, weekday } from '../../core/scheduleDates'
import {
  generatePeriods,
  periodTemplates,
  toMinutes,
  toTime,
  validatePeriods,
} from '../../core/periods'
import type { PeriodTime, SemesterConfig } from '../../../shell/types/models'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const emit = defineEmits<{ save: [semester: SemesterConfig]; cancel: [] }>()
const store = useScheduleStore()
const startDate = ref(store.semester.startDate)
const totalWeeks = ref(store.semester.totalWeeks)
const periods = ref<PeriodTime[]>(store.semester.periods.map((row) => ({ ...row })))
const submitted = ref(false)
const template = ref('')

const startInfo = computed(() => {
  if (!startDate.value) return ''
  try {
    const day = weekday(dateKey(startDate.value))
    if (day === 1) return ''
    return '这一天是' + '一二三四五六日'[day - 1].replace(/^/, '周') + '，第一周会从这周的周一算起'
  } catch {
    return ''
  }
})
// 选了非周一的日期时，按所在周的周一保存，保证「第几周」计算准确
const monday = computed(() => {
  try {
    const key = dateKey(startDate.value)
    return addDays(key, 1 - weekday(key))
  } catch {
    return ''
  }
})
const endDate = computed(() =>
  monday.value && totalWeeks.value > 0 ? addDays(monday.value, totalWeeks.value * 7 - 1) : '',
)
const usedPeriods = computed(() =>
  Math.max(0, ...store.courses.flatMap((c) => c.sessions.map((s) => s.endPeriod))),
)
const usedWeeks = computed(() =>
  Math.max(0, ...store.courses.flatMap((c) => c.sessions.flatMap((s) => s.weeks))),
)

const error = computed(() => {
  if (!monday.value) return '请选择开学第一周中的任意一天'
  if (!Number.isInteger(totalWeeks.value) || totalWeeks.value < 1 || totalWeeks.value > 30)
    return '学期周数应为 1 到 30 的整数'
  if (usedWeeks.value > totalWeeks.value)
    return '已有课程排到了第 ' + usedWeeks.value + ' 周，学期周数不能少于它'
  const periodError = validatePeriods(periods.value)
  if (periodError) return periodError
  if (usedPeriods.value > periods.value.length)
    return '已有课程用到了第 ' + usedPeriods.value + ' 节，每天的节数不能少于它'
  return ''
})

function applyTemplate() {
  const found = periodTemplates.find((t) => t.id === template.value)
  if (!found) return
  periods.value = generatePeriods(found.rule)
}
function addPeriod() {
  const last = periods.value.at(-1)
  const length = last ? toMinutes(last.end) - toMinutes(last.start) : 45
  const start = last ? toMinutes(last.end) + 10 : 8 * 60
  periods.value.push({
    index: periods.value.length + 1,
    start: toTime(start),
    end: toTime(start + length),
  })
}
function removePeriod(i: number) {
  periods.value.splice(i, 1)
  periods.value.forEach((p, n) => (p.index = n + 1))
}
function save() {
  submitted.value = true
  if (error.value) return
  emit('save', {
    startDate: monday.value,
    totalWeeks: totalWeeks.value,
    periods: periods.value.map((p, i) => ({ index: i + 1, start: p.start, end: p.end })),
  })
}
</script>
<template>
  <form class="semester" novalidate @submit.prevent="save">
    <div class="grid-2">
      <label class="field">
        <span>开学第一周</span>
        <input v-model="startDate" type="date" />
        <span class="hint">{{ startInfo || '选择第一周里的任意一天即可' }}</span>
      </label>
      <div class="field">
        <span>学期共几周</span>
        <div class="row">
          <input
            v-model.number="totalWeeks"
            aria-label="学期周数"
            type="number"
            min="1"
            max="30"
            class="weeks-input"
          />
          <button
            v-for="n in [16, 18, 20]"
            :key="n"
            type="button"
            class="chip"
            :aria-pressed="totalWeeks === n"
            @click="totalWeeks = n"
          >
            {{ n }} 周
          </button>
        </div>
        <span v-if="endDate" class="hint">{{ monday }} 至 {{ endDate }}</span>
      </div>
    </div>

    <div class="periods">
      <div class="periods-head">
        <div>
          <span class="field-label">作息时间</span>
          <p class="hint">
            每天 {{ periods.length }} 节课。可以套用常见作息，再按学校的实际时间微调。
          </p>
        </div>
        <div class="row">
          <label class="sr-only" for="period-template">常见作息</label>
          <select id="period-template" v-model="template" class="template">
            <option value="">套用常见作息…</option>
            <option v-for="t in periodTemplates" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>
          <button type="button" class="btn" :disabled="!template" @click="applyTemplate">
            套用
          </button>
        </div>
      </div>
      <ol class="period-list">
        <li v-for="(p, i) in periods" :key="i">
          <span class="idx num">{{ i + 1 }}</span>
          <label>
            <span class="sr-only">第 {{ i + 1 }} 节上课</span>
            <input v-model="p.start" type="time" />
          </label>
          <span class="dash">–</span>
          <label>
            <span class="sr-only">第 {{ i + 1 }} 节下课</span>
            <input v-model="p.end" type="time" />
          </label>
          <button
            type="button"
            class="btn ghost icon sm"
            :disabled="periods.length <= 1"
            :aria-label="'删除第 ' + (i + 1) + ' 节'"
            @click="removePeriod(i)"
          >
            <StudyIcon name="close" :size="15" />
          </button>
        </li>
      </ol>
      <button type="button" class="btn sm" :disabled="periods.length >= 20" @click="addPeriod">
        <StudyIcon name="plus" :size="15" />
        增加一节
      </button>
    </div>

    <p v-if="submitted && error" role="alert">{{ error }}</p>
    <div class="toolbar">
      <button class="btn primary">保存学期设置</button>
      <button type="button" class="btn" @click="emit('cancel')">取消</button>
    </div>
  </form>
</template>
<style scoped>
.semester {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.1rem;
}
.semester .grid-2 {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
}
.semester .grid-2 .row {
  display: grid;
  grid-template-columns: minmax(4rem, 1.2fr) repeat(3, minmax(0, 1fr));
  gap: 0.42rem;
}
.semester .chip {
  min-height: 38px;
  justify-content: center;
  padding-inline: 0.15rem;
}
.weeks-input {
  padding-inline: 0.55rem;
}
.periods {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.7rem;
}
.periods-head .row {
  max-width: 100%;
}
.periods-head {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  align-items: flex-end;
}
.template {
  width: auto !important;
  max-width: 16rem;
}
.period-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
  gap: 0.4rem 1rem;
}
.period-list li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.period-list label {
  min-width: 0;
}
.period-list input {
  min-height: 36px !important;
  padding: 0.3rem 0.45rem !important;
}
.idx {
  width: 1.6rem;
  text-align: right;
  color: var(--muted);
  font-weight: 650;
}
.dash {
  color: var(--muted);
}
</style>
