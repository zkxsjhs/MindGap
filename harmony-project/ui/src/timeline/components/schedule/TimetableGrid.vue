<!-- 课表网格：列是星期，行是节次；空白格子可以直接点击添加课程。
     正在查看本周时，今天这一列和「现在」所在位置用荧光黄标出。窄屏自动改为按天查看。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Course, CourseSession } from '../../../shell/types/models'
import { useScheduleStore } from '../../stores/schedule'
import { addDays, dateKey, weekday } from '../../core/scheduleDates'
import { getWeekIndex, minutesOfDay } from '../../core/schedule'
import { toMinutes } from '../../core/periods'
import { weekdays } from '../../core/courseValidation'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ week: number; mode: 'week' | 'day'; now: number; startDay?: number }>()
const emit = defineEmits<{
  select: [course: Course]
  create: [slot: { day: number; period: number }]
}>()
const store = useScheduleStore()
const periods = computed(() => store.semester.periods)
const today = computed(() => dateKey(props.now))
const isThisWeek = computed(() => getWeekIndex(props.now, store.semester.startDate) === props.week)
const todayIndex = computed(() => (isThisWeek.value ? weekday(today.value) : 0))
const selectedDay = ref(props.startDay ?? weekday(today.value))
watch(
  () => props.startDay,
  (day) => {
    if (day) selectedDay.value = day
  },
)
watch(
  () => props.week,
  () => {
    if (isThisWeek.value) selectedDay.value = todayIndex.value
  },
)
const dates = computed(() =>
  weekdays.map((_, i) => {
    const date = addDays(store.semester.startDate, (props.week - 1) * 7 + i)
    return Number(date.slice(5, 7)) + '/' + Number(date.slice(8, 10))
  }),
)
interface Entry {
  course: Course
  session: CourseSession
  key: string
}
const entries = computed<Entry[]>(() =>
  store.courses.flatMap((course) =>
    course.sessions
      .filter((session) => session.weeks.includes(props.week))
      .map((session, i) => ({
        course,
        session,
        key: course.id + '/' + i + '/' + session.dayOfWeek + '/' + session.startPeriod,
      })),
  ),
)
const rowOf = (index: number) => periods.value.findIndex((p) => p.index === index) + 2
// 被课程占用的格子，空白格子才显示「添加」按钮
const occupied = computed(() => {
  const set = new Set<string>()
  for (const e of entries.value)
    for (let p = e.session.startPeriod; p <= e.session.endPeriod; p++)
      set.add(e.session.dayOfWeek + '-' + p)
  return set
})
const minute = computed(() => minutesOfDay(props.now))
// 「现在」落在哪一节：上课中返回节次和进度；课间返回下一节、进度 0
const nowMark = computed(() => {
  if (!isThisWeek.value) return null
  for (const [i, p] of periods.value.entries()) {
    const start = toMinutes(p.start)
    const end = toMinutes(p.end)
    if (minute.value < start) return i === 0 ? null : { row: i + 2, pct: 0 }
    if (minute.value < end)
      return { row: i + 2, pct: ((minute.value - start) / (end - start)) * 100 }
  }
  return null
})
function isNow(e: Entry) {
  if (!isThisWeek.value || e.session.dayOfWeek !== todayIndex.value) return false
  const start = periods.value.find((p) => p.index === e.session.startPeriod)?.start ?? ''
  const end = periods.value.find((p) => p.index === e.session.endPeriod)?.end ?? ''
  return toMinutes(start) <= minute.value && minute.value < toMinutes(end)
}
const dayEntries = computed(() =>
  entries.value
    .filter((e) => e.session.dayOfWeek === selectedDay.value)
    .sort((a, b) => a.session.startPeriod - b.session.startPeriod),
)
// 日视图：按节次排出课程和空档，空档可以直接添加
const dayTimeline = computed(() => {
  const rows: ({ type: 'lesson'; entry: Entry } | { type: 'free'; period: number })[] = []
  let cursor = periods.value[0]?.index ?? 1
  for (const e of dayEntries.value) {
    for (; cursor < e.session.startPeriod; cursor++) rows.push({ type: 'free', period: cursor })
    rows.push({ type: 'lesson', entry: e })
    cursor = Math.max(cursor, e.session.endPeriod + 1)
  }
  const last = periods.value.at(-1)?.index ?? 0
  for (; cursor <= last; cursor++) rows.push({ type: 'free', period: cursor })
  return rows
})
function time(index: number, end = false) {
  const period = periods.value.find((row) => row.index === index)
  return end ? period?.end : period?.start
}
</script>
<template>
  <section class="timetable" aria-label="课程表">
    <div v-if="mode === 'week'" class="week-scroll">
      <div
        class="week-board"
        :style="{ gridTemplateRows: 'auto repeat(' + periods.length + ', minmax(3.4rem, auto))' }"
      >
        <span class="corner" />
        <div
          v-for="(name, i) in weekdays"
          :key="name"
          class="day-head"
          :class="{ today: todayIndex === i + 1 }"
          :style="{ gridColumn: i + 2, gridRow: 1 }"
        >
          <b>{{ name }}</b>
          <span class="num">{{ dates[i] }}</span>
        </div>
        <div
          v-for="(period, i) in periods"
          :key="'p' + period.index"
          class="period"
          :class="{ current: nowMark?.row === i + 2 }"
          :style="{ gridColumn: 1, gridRow: i + 2 }"
        >
          <b class="num">{{ period.index }}</b>
          <small class="num">{{ period.start }}</small>
        </div>
        <template v-for="(period, i) in periods" :key="'r' + period.index">
          <template v-for="d in 7" :key="d + '-' + period.index">
            <button
              v-if="!occupied.has(d + '-' + period.index)"
              class="slot"
              :class="{ today: todayIndex === d }"
              :style="{ gridColumn: d + 1, gridRow: i + 2 }"
              :aria-label="weekdays[d - 1] + '第 ' + period.index + ' 节，添加课程'"
              @click="emit('create', { day: d, period: period.index })"
            >
              <StudyIcon name="plus" :size="16" />
            </button>
          </template>
        </template>
        <button
          v-for="e in entries"
          :key="e.key"
          class="lesson"
          :class="{ now: isNow(e) }"
          :style="{
            gridColumn: e.session.dayOfWeek + 1,
            gridRow:
              rowOf(e.session.startPeriod) +
              ' / span ' +
              (e.session.endPeriod - e.session.startPeriod + 1),
            '--c': e.course.color,
          }"
          @click="emit('select', e.course)"
        >
          <b>{{ e.course.name }}</b>
          <span v-if="e.course.location">{{ e.course.location }}</span>
          <span v-if="e.course.teacher" class="teacher">{{ e.course.teacher }}</span>
        </button>
        <div
          v-if="nowMark && todayIndex"
          class="now-cell"
          :style="{ gridColumn: todayIndex + 1, gridRow: nowMark.row }"
          aria-hidden="true"
        >
          <i :style="{ top: nowMark.pct + '%' }" />
        </div>
      </div>
    </div>
    <div v-else class="day-board">
      <div class="day-tabs" role="group" aria-label="选择星期">
        <button
          v-for="(name, i) in weekdays"
          :key="name"
          :aria-pressed="selectedDay === i + 1"
          :class="{ today: todayIndex === i + 1 }"
          @click="selectedDay = i + 1"
        >
          <span>{{ name.slice(1) }}</span>
          <small class="num">{{ dates[i] }}</small>
          <span class="dots" aria-hidden="true">
            <i
              v-for="e in entries.filter((e) => e.session.dayOfWeek === i + 1).slice(0, 3)"
              :key="e.key"
              :style="{ background: e.course.color }"
            />
          </span>
        </button>
      </div>
      <ol class="day-list">
        <li
          v-for="row in dayTimeline"
          :key="row.type === 'lesson' ? row.entry.key : 'f' + row.period"
        >
          <button
            v-if="row.type === 'lesson'"
            class="day-lesson"
            :class="{ now: isNow(row.entry) }"
            :style="{ '--c': row.entry.course.color }"
            @click="emit('select', row.entry.course)"
          >
            <span class="when num">
              {{ time(row.entry.session.startPeriod) }}
              <small>{{ time(row.entry.session.endPeriod, true) }}</small>
            </span>
            <span class="what">
              <b>{{ row.entry.course.name }}</b>
              <small>
                第 {{ row.entry.session.startPeriod }}–{{ row.entry.session.endPeriod }} 节
                <template v-if="row.entry.course.location">
                  　{{ row.entry.course.location }}
                </template>
                <template v-if="row.entry.course.teacher">
                  　{{ row.entry.course.teacher }}
                </template>
              </small>
            </span>
            <span v-if="isNow(row.entry)" class="badge marker">上课中</span>
          </button>
          <button
            v-else
            class="day-free"
            :aria-label="weekdays[selectedDay - 1] + '第 ' + row.period + ' 节，添加课程'"
            @click="emit('create', { day: selectedDay, period: row.period })"
          >
            <span class="when num">{{ time(row.period) }}</span>
            <span>第 {{ row.period }} 节　空闲</span>
            <StudyIcon name="plus" :size="15" />
          </button>
        </li>
      </ol>
    </div>
  </section>
</template>
<style scoped>
.timetable {
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--sheet-edge), var(--shadow-sheet);
  /* clip 而非 hidden：不形成滚动容器，表头才能吸顶 */
  overflow: clip;
}
.week-board {
  display: grid;
  grid-template-columns: 3.6rem repeat(7, minmax(0, 1fr));
  background:
    linear-gradient(var(--grid-line) 1px, transparent 1px) 0 0 / 100% 14px,
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px) 0 0 / 14px 100%,
    var(--surface);
}
.corner,
.day-head {
  position: sticky;
  top: var(--topbar-h);
  z-index: 3;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}
.day-head {
  display: grid;
  justify-items: center;
  gap: 0;
  padding: 0.55rem 0.25rem;
  line-height: 1.25;
}
.day-head b {
  font-size: 0.88rem;
}
.day-head span {
  font-size: 0.78rem;
  color: var(--muted);
}
.day-head.today {
  background: linear-gradient(
    180deg,
    var(--marker-soft),
    color-mix(in srgb, var(--marker-soft) 40%, var(--surface))
  );
  box-shadow: inset 0 3px 0 var(--marker);
}
.day-head.today span {
  color: var(--marker-ink);
}
.period {
  display: grid;
  align-content: center;
  justify-items: center;
  border-right: 1px solid var(--line);
  border-top: 1px dashed var(--line);
  background: var(--surface);
  line-height: 1.2;
}
.period b {
  font-size: 1rem;
  color: var(--ink-2);
}
.period small {
  font-size: 0.7rem;
  color: var(--muted);
}
.period.current b {
  background: var(--marker);
  color: var(--on-marker);
  border-radius: 5px;
  padding: 0 0.35rem;
}
.slot {
  border: 0;
  border-top: 1px dashed var(--line);
  border-left: 1px solid color-mix(in srgb, var(--line) 50%, transparent);
  background: transparent;
  color: transparent;
  display: grid;
  place-items: center;
}
.slot.today {
  background: color-mix(in srgb, var(--marker-soft) 30%, transparent);
}
.slot:hover,
.slot:focus-visible {
  color: var(--pine);
  background: var(--pine-soft);
}
.lesson {
  position: relative;
  z-index: 1;
  margin: 3px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  padding: 0.45rem 0.5rem 0.45rem 0.65rem;
  border: 0;
  border-radius: 10px;
  text-align: left;
  overflow: hidden;
  background: linear-gradient(
    165deg,
    color-mix(in srgb, var(--c) 22%, var(--surface)),
    color-mix(in srgb, var(--c) 9%, var(--surface))
  );
  color: var(--ink);
  box-shadow:
    inset 3px 0 0 var(--c),
    inset 0 1px 0 color-mix(in srgb, var(--surface) 70%, transparent),
    0 1px 2px color-mix(in srgb, var(--c) 25%, transparent);
  transition:
    transform 0.25s var(--ease),
    box-shadow 0.25s;
}
.lesson:hover {
  transform: translateY(-2px) scale(1.015);
  box-shadow:
    inset 3px 0 0 var(--c),
    0 14px 26px -14px var(--c);
}
.lesson b {
  font-size: 0.86rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.lesson span {
  font-size: 0.74rem;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.lesson .teacher {
  color: var(--muted);
}
.lesson.now {
  outline: 2px solid var(--marker);
  outline-offset: 1px;
  box-shadow:
    inset 3px 0 0 var(--c),
    0 0 18px -2px color-mix(in srgb, var(--marker) 70%, transparent);
}
.now-cell {
  position: relative;
  z-index: 2;
  pointer-events: none;
}
.now-cell i {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--marker);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--marker) 40%, transparent);
}
.now-cell i::before {
  content: '';
  position: absolute;
  left: -4px;
  top: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--marker);
  box-shadow: 0 0 10px 2px color-mix(in srgb, var(--marker) 70%, transparent);
}

.dots {
  display: flex;
  gap: 2px;
  height: 4px;
  margin-top: 0.3rem;
}
.dots i {
  height: 4px;
  width: 4px;
  border-radius: 50%;
}
.day-tabs button[aria-pressed='true'] .dots i {
  outline: 1px solid var(--on-pine);
}
.day-tabs {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  padding: 0.5rem;
  border-bottom: 1px solid var(--line);
}
.day-tabs button {
  display: grid;
  justify-items: center;
  border: 0;
  background: transparent;
  padding: 0.35rem 0;
  border-radius: var(--r-md);
  color: var(--ink-2);
  font-weight: 600;
  transition:
    background 0.22s var(--ease),
    color 0.22s var(--ease);
}
.day-tabs small {
  font-size: 0.7rem;
  color: var(--muted);
  font-weight: 400;
}
.day-tabs button.today small {
  color: var(--marker-ink);
}
.day-tabs button.today {
  box-shadow: inset 0 -3px 0 var(--marker);
}
.day-tabs button[aria-pressed='true'] {
  background: var(--pine);
  color: var(--on-pine);
}
.day-tabs button[aria-pressed='true'] small {
  color: inherit;
  opacity: 0.85;
}
.day-list {
  list-style: none;
  margin: 0;
  padding: 0.5rem;
  display: grid;
  gap: 0.35rem;
}
.day-lesson,
.day-free {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  text-align: left;
  border: 0;
  border-radius: var(--r-md);
}
.day-lesson {
  padding: 0.7rem 0.8rem;
  background: color-mix(in srgb, var(--c) 14%, var(--surface));
  box-shadow: inset 4px 0 0 var(--c);
}
.day-lesson.now {
  outline: 2px solid var(--marker);
}
.day-free {
  padding: 0.45rem 0.8rem;
  background: transparent;
  color: var(--muted);
  font-size: 0.85rem;
  min-height: 44px;
  border: 1px dashed var(--line);
}
.day-free:hover {
  background: var(--pine-soft);
  color: var(--pine-ink);
}
.day-free svg {
  margin-left: auto;
}
.when {
  display: grid;
  min-width: 3.2rem;
  font-weight: 650;
  line-height: 1.2;
}
.when small {
  color: var(--muted);
  font-weight: 400;
}
.what {
  display: grid;
  flex: 1;
  min-width: 0;
}
.what small {
  color: var(--ink-2);
  font-size: 0.8rem;
}
@media (max-width: 760px) {
  .week-scroll {
    overflow: auto;
    max-height: 66vh;
    max-height: 66dvh;
    overscroll-behavior: contain;
  }
  .week-board {
    min-width: 41rem;
    grid-template-columns: 2.9rem repeat(7, minmax(0, 1fr));
  }
  .day-head,
  .corner {
    top: 0;
  }
  .period,
  .corner {
    position: sticky;
    left: 0;
    z-index: 2;
    box-shadow: 4px 0 8px -6px var(--line-strong);
  }
  .corner {
    z-index: 4;
  }
  .lesson {
    margin: 2px;
    padding: 0.45rem;
  }
  .lesson b {
    font-size: 0.8rem;
  }
  .day-tabs {
    background: linear-gradient(170deg, var(--tone-soft), var(--surface));
  }
  .day-tabs button[aria-pressed='true'] {
    background: var(--grad-pine);
    box-shadow: var(--glow-pine);
  }
  .day-lesson .what {
    overflow-wrap: anywhere;
  }
  .day-free {
    background: var(--surface-2);
  }
  .day-list li {
    animation: show 0.25s var(--ease);
  }
  @keyframes show {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }
}
</style>
