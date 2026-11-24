<!-- 桌面按节次纵向排布，窄屏按天排列，块的高度与课程跨度对应。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Course } from '../../types/models'
import { useScheduleStore } from '../../stores/schedule'
import { dateKey, weekday } from '../../core/scheduleDates'
import { weekdays } from '../../core/validate/course'
const props = defineProps<{ week: number; mode: 'week' | 'day' }>()
const emit = defineEmits<{ select: [course: Course] }>()
const store = useScheduleStore()
const day = ref(weekday(dateKey(new Date())))
const entries = computed(() =>
  store.courses.flatMap((course) =>
    course.sessions
      .filter((session) => session.weeks.includes(props.week))
      .map((session) => ({ course, session })),
  ),
)
const selected = computed(() =>
  entries.value
    .filter((row) => row.session.dayOfWeek === day.value)
    .sort((a, b) => a.session.startPeriod - b.session.startPeriod),
)
function time(index: number, end = false) {
  const period = store.semester.periods.find((row) => row.index === index)
  return end ? period?.end : period?.start
}
function key(id: string, day: number, period: number) {
  return [id, day, period].join('/')
}
</script>
<template>
  <section class="panel timetable" :class="{ daymode: mode === 'day' }">
    <div class="week-board">
      <span class="corner">节次</span>
      <strong v-for="(name, i) in weekdays" :key="name" :style="{ gridColumn: i + 2, gridRow: 1 }">
        {{ name }}
      </strong>
      <span
        v-for="(period, i) in store.semester.periods"
        :key="period.index"
        class="period"
        :style="{ gridColumn: 1, gridRow: i + 2 }"
      >
        {{ period.index }}
        <small>{{ period.start }}</small>
      </span>
      <button
        v-for="item in entries"
        :key="key(item.course.id, item.session.dayOfWeek, item.session.startPeriod)"
        class="lesson"
        :style="{
          gridColumn: item.session.dayOfWeek + 1,
          gridRow:
            store.semester.periods.findIndex((p) => p.index === item.session.startPeriod) +
            2 +
            ' / span ' +
            (item.session.endPeriod - item.session.startPeriod + 1),
          borderColor: item.course.color,
        }"
        @click="emit('select', item.course)"
      >
        <b>{{ item.course.name }}</b>
        <span>{{ item.course.location || '地点待定' }}</span>
      </button>
    </div>
    <div class="day-board">
      <div class="weekday-tabs" role="group" aria-label="选择星期">
        <button
          v-for="(name, i) in weekdays"
          :key="name"
          class="btn"
          :aria-pressed="day === i + 1"
          @click="day = i + 1"
        >
          {{ name }}
        </button>
      </div>
      <button
        v-for="item in selected"
        :key="key(item.course.id, day, item.session.startPeriod)"
        class="day-row"
        :style="{ borderColor: item.course.color }"
        @click="emit('select', item.course)"
      >
        <span>{{ time(item.session.startPeriod) }}–{{ time(item.session.endPeriod, true) }}</span>
        <strong>{{ item.course.name }}</strong>
        <span>
          {{ item.course.location || '地点待定' }} · {{ item.course.teacher || '教师待定' }}
        </span>
      </button>
      <p v-if="!selected.length">这一天没有排课。</p>
    </div>
  </section>
</template>
<style scoped>
.timetable {
  overflow: hidden;
}
.week-board {
  display: grid;
  grid-template-columns: 3rem repeat(7, minmax(0, 1fr));
  grid-auto-rows: minmax(3.3rem, auto);
  gap: 3px;
  background: #e4e9df;
}
.week-board > strong,
.corner,
.period {
  display: grid;
  align-content: center;
  justify-items: center;
  background: #f8faf4;
  font-size: 0.84rem;
}
.period small {
  font-size: 0.65rem;
}
.lesson,
.day-row {
  text-align: left;
  border: 0;
  border-left: 4px solid;
  background: #edf3e9;
  color: #243d2f;
  cursor: pointer;
}
.lesson {
  padding: 0.35rem;
  overflow-wrap: anywhere;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
}
.lesson span {
  font-size: 0.75rem;
}
.day-board,
.daymode .week-board {
  display: none;
}
.daymode .day-board {
  display: grid;
  gap: 0.65rem;
}
.weekday-tabs {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
}
.weekday-tabs .btn[aria-pressed='true'] {
  background: #285940;
  color: white;
}
.day-row {
  padding: 0.7rem;
  display: grid;
  gap: 0.25rem;
  border-radius: 4px;
}
@media (max-width: 850px) {
  .week-board {
    display: none;
  }
  .day-board {
    display: grid;
    gap: 0.65rem;
  }
}
</style>
