<!-- 今日：今天的课和「现在」的位置、番茄专注、继续阅读和最近笔记。第一次使用时显示上手步骤。 -->
<script setup lang="ts">
import { plainText } from '../../notes-code/core/markdown/plain'
import { computed } from 'vue'
import { useScheduleStore } from '../stores/schedule'
import { useFilesStore } from '../../courseware/stores/files'
import { useNotesStore } from '../../notes-code/stores/notes'
import { useSettingsStore } from '../../shell/stores/settings'
import {
  getWeekIndex,
  nextCourse,
  semesterPhase,
  todayStatus,
  getCoursesOn,
  minutesOfDay,
} from '../core/schedule'
import { dateKey, addDays, weekday } from '../core/scheduleDates'
import { useNow } from '../composables/useNow'
import FocusCard from '../components/home/FocusCard.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import { currentUser } from '../../shell/services/users'

const schedule = useScheduleStore()
const files = useFilesStore()
const notes = useNotesStore()
const settings = useSettingsStore()
const now = useNow(30_000)

const hour = computed(() => Math.floor(minutesOfDay(now.value) / 60))
const greeting = computed(() => {
  const h = hour.value
  if (h < 5) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 13) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})
const title = computed(() => {
  const name = currentUser.value?.name
  return name ? greeting.value + '，' + name : greeting.value
})
const date = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Shanghai',
  }).format(now.value),
)
const week = computed(() => getWeekIndex(now.value, schedule.semester.startDate))
const phase = computed(() => semesterPhase(now.value, schedule.semester))
const status = computed(() => todayStatus(now.value, schedule.semester, schedule.courses))
const next = computed(() =>
  status.value.upcoming || !schedule.courses.length
    ? null
    : nextCourse(addDays(dateKey(now.value), 1), schedule.semester, schedule.courses),
)
const minute = computed(() => minutesOfDay(now.value))
const today = computed(() => dateKey(now.value))
const days = computed(() =>
  Array.from('一二三四五六日', (label, index) => {
    const key = addDays(today.value, 1 - weekday(today.value) + index)
    const rows = getCoursesOn(key, schedule.semester, schedule.courses)
    return {
      key,
      label,
      date: Number(key.slice(-2)),
      colors: rows.slice(0, 3).map((r) => r.course.color),
    }
  }),
)
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
function rowState(start: string, end: string) {
  if (minute.value >= toMin(end)) return 'done'
  if (minute.value >= toMin(start)) return 'now'
  return 'later'
}
function wait(minutes: number) {
  return minutes < 60
    ? minutes + ' 分钟'
    : Math.floor(minutes / 60) + ' 小时' + (minutes % 60 ? ' ' + (minutes % 60) + ' 分' : '')
}
function nextDayLabel(d: string) {
  const diff = Math.round((Date.parse(d) - Date.parse(dateKey(now.value))) / 86_400_000)
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  return Number(d.slice(5, 7)) + '月' + Number(d.slice(8, 10)) + '日'
}

const recent = computed(() =>
  [...files.files]
    .sort((a, b) => (b.lastOpenedAt || b.createdAt) - (a.lastOpenedAt || a.createdAt))
    .slice(0, 4),
)
const lastNotes = computed(() =>
  [...notes.notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4),
)
const steps = computed(() => [
  {
    done: schedule.configured,
    label: '设置学期',
    icon: 'schedule',
    tone: 'schedule',
    to: '/schedule?setup=1',
  },
  {
    done: schedule.courses.length > 0,
    label: '添加课程',
    icon: 'plus',
    tone: 'snippets',
    to: '/schedule?add=1',
  },
  {
    done: files.files.length > 0,
    label: '导入课件',
    icon: 'upload',
    tone: 'library',
    to: '/library?import=1',
  },
])
const doneCount = computed(() => steps.value.filter((s) => s.done).length)
const showGuide = computed(() => !settings.guideDismissed && doneCount.value < steps.value.length)
function course(id?: string) {
  return schedule.courses.find((c) => c.id === id)
}
function preview(text: string) {
  return plainText(text)
}
function ago(ms: number) {
  const m = Math.round((now.value - ms) / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return m + ' 分钟前'
  if (m < 1440) return Math.round(m / 60) + ' 小时前'
  return Math.round(m / 1440) + ' 天前'
}
</script>
<template>
  <main class="page home">
    <header class="page-head hero">
      <span
        v-if="schedule.configured && phase === 'during'"
        class="week-mark num"
        aria-hidden="true"
      >
        {{ week }}
      </span>
      <div class="welcome">
        <h1>{{ title }}</h1>
        <p class="sub">
          {{ date }}
          <template v-if="schedule.configured">
            <span v-if="phase === 'during'" class="week num marker-stroke">第 {{ week }} 周</span>
            <span v-else-if="phase === 'before'" class="week">距开学还有 {{ 1 - week }} 周</span>
            <span v-else class="week">本学期已结束</span>
          </template>
        </p>
      </div>
      <svg
        class="desk-art"
        aria-hidden="true"
        viewBox="0 0 146 106"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <ellipse cx="72" cy="90" rx="61" ry="5" fill="var(--pine)" opacity=".1" />
        <g class="sky">
          <template v-if="hour < 5 || hour >= 19">
            <path d="M88 9a25 25 0 1 0 26 32A24 24 0 0 1 88 9Z" fill="var(--marker)" />
          </template>
          <template v-else>
            <circle cx="86" cy="37" r="21" fill="var(--marker)" />
            <path
              d="M86 5v5m17 1-3 4m-31-4 3 4M57 23l4 2m52-3-4 3"
              stroke="var(--tone-today)"
              stroke-width="3"
            />
          </template>
          <path
            d="M33 22q0 8-8 8 8 0 8 8 0-8 8-8-8 0-8-8Zm86 9q0 6-6 6 6 0 6 6 0-6 6-6-6 0-6-6Z"
            fill="var(--tone-today)"
          />
        </g>
        <g stroke="var(--pine-strong)" stroke-width="2.5">
          <path fill="var(--pine)" d="M29 50 14 83q30-4 55 10 22-12 58-9l-13-35-42 7Z" />
          <path fill="var(--surface-3)" d="M33 42 19 78q28-3 50 11 23-13 54-10l-12-36-37 9Z" />
          <path
            fill="var(--surface)"
            d="M37 37 24 73q26-3 45 15 22-16 49-14l-11-36q-18-3-35 12-13-13-35-13Z"
          />
          <path d="m72 50-3 38" />
          <path
            d="M42 47q12 0 21 8m-24-1q10 0 20 7m-22 0q11 0 18 6M82 55q9-7 20-7m-20 14q11-7 17-6"
            opacity=".38"
            stroke-width="2"
          />
        </g>
        <path d="m91 63 9-3 8 24-6-1-4 5Z" fill="var(--tone-focus)" />
        <g class="pencil" stroke="var(--pine-strong)" stroke-width="2">
          <path fill="var(--marker)" d="m42 63 10-9 10-29q1-4-4-5t-6 3L42 52Z" />
          <path fill="var(--paper-page)" d="m42 63 10-9-10-2Z" />
          <path d="m51 27 9 3m-17 28 3 1" />
        </g>
      </svg>
    </header>

    <section v-if="showGuide" class="guide card">
      <div class="guide-head">
        <h2>布置书桌</h2>
        <span class="num small muted">{{ doneCount }} / {{ steps.length }}</span>
        <button
          class="btn ghost icon sm"
          aria-label="不再显示上手步骤"
          @click="settings.guideDismissed = true"
        >
          <StudyIcon name="close" :size="16" />
        </button>
      </div>
      <ol class="steps">
        <li v-for="s in steps" :key="s.to" :class="{ done: s.done }" :data-tone="s.tone">
          <RouterLink :to="s.to" :aria-label="s.done ? s.label + '，已完成' : s.label">
            <StudyIcon :name="s.done ? 'check' : s.icon" :size="17" :stroke="2" />
            {{ s.label }}
          </RouterLink>
        </li>
      </ol>
    </section>

    <div class="top-grid">
      <section class="card today tape" data-tone="schedule">
        <div class="card-head">
          <h2>
            <span class="tile solid"><StudyIcon name="schedule" :size="17" /></span>
            今天的课
          </h2>
          <RouterLink to="/schedule">课程表</RouterLink>
        </div>
        <nav v-if="phase === 'during'" class="week-strip" aria-label="查看本周课程">
          <RouterLink
            v-for="d in days"
            :key="d.key"
            :to="'/schedule?day=' + weekday(d.key)"
            :aria-label="d.key + ' 周' + d.label"
            :class="{ current: d.key === today }"
          >
            <small>{{ d.label }}</small>
            <b class="num">{{ d.date }}</b>
            <span aria-hidden="true">
              <i v-for="(color, i) in d.colors" :key="i" :style="{ background: color }" />
            </span>
          </RouterLink>
        </nav>
        <template v-if="status.rows.length">
          <ol class="timeline">
            <li
              v-for="r in status.rows"
              :key="r.course.id + r.sessionIdx"
              :class="rowState(r.startTime, r.endTime)"
              :style="{ '--c': r.course.color }"
            >
              <span class="t num">
                {{ r.startTime }}
                <small>{{ r.endTime }}</small>
              </span>
              <RouterLink
                class="lesson"
                :class="{ beam: rowState(r.startTime, r.endTime) === 'now' }"
                :to="'/schedule?course=' + r.course.id"
              >
                <b>{{ r.course.name }}</b>
                <small>
                  {{
                    [r.course.location, r.course.teacher].filter(Boolean).join('　') ||
                    '第 ' + r.session.startPeriod + '–' + r.session.endPeriod + ' 节'
                  }}
                </small>
                <span v-if="rowState(r.startTime, r.endTime) === 'now'" class="now-info">
                  <span class="badge marker">上课中，还有 {{ status.minutesLeft }} 分钟</span>
                  <span class="progress">
                    <i :style="{ width: status.progress * 100 + '%' }" />
                  </span>
                </span>
                <span v-else-if="status.upcoming === r && !status.current" class="badge pine">
                  {{ wait(status.minutesLeft) }}后上课
                </span>
              </RouterLink>
            </li>
          </ol>
        </template>
        <div v-else class="no-class">
          <template v-if="!schedule.courses.length">
            <p>今天还没有安排</p>
            <RouterLink class="link-btn" to="/schedule?add=1">
              <StudyIcon name="plus" :size="15" />
              添加课程
            </RouterLink>
          </template>
          <template v-else>
            <p class="big">今天没有课</p>
            <p v-if="next" class="muted">
              下一节在{{ nextDayLabel(next.date) }} {{ next.startTime }}　
              <b :style="{ color: next.course.color }">{{ next.course.name }}</b>
            </p>
          </template>
        </div>
        <p
          v-if="status.rows.length && !status.current && !status.upcoming && next"
          class="after muted small"
        >
          今天的课都上完了。下一节在{{ nextDayLabel(next.date) }} {{ next.startTime }}
          {{ next.course.name }}
        </p>
      </section>
      <FocusCard />
    </div>

    <div class="bottom-grid">
      <section class="card" data-tone="library">
        <div class="card-head">
          <h2>
            <span class="tile solid"><StudyIcon name="library" :size="17" /></span>
            继续阅读
          </h2>
          <RouterLink to="/library">课件库</RouterLink>
        </div>
        <div v-if="recent.length" class="files">
          <RouterLink
            v-for="f in recent"
            :key="f.id"
            class="file"
            :to="'/reader/' + f.id + '?page=' + f.lastPage"
          >
            <span class="type" :class="f.type">{{ f.type === 'pdf' ? 'PDF' : 'PPT' }}</span>
            <span class="meta">
              <b class="ellipsis">{{ f.name }}</b>
              <small>
                <template v-if="course(f.courseId)">{{ course(f.courseId)?.name }}　</template>
                <template v-if="f.pageCount">第 {{ f.lastPage }} / {{ f.pageCount }} 页</template>
                <template v-else>还没打开过</template>
              </small>
              <span v-if="f.pageCount" class="progress">
                <i :style="{ width: (f.lastPage / f.pageCount) * 100 + '%' }" />
              </span>
            </span>
          </RouterLink>
        </div>
        <div v-else class="mini-empty">
          <p>支持 PDF 和 PPTX，自动记住阅读进度。</p>
          <RouterLink class="btn" to="/library?import=1">导入课件</RouterLink>
        </div>
      </section>
      <section class="card" data-tone="notes">
        <div class="card-head">
          <h2>
            <span class="tile solid"><StudyIcon name="notes" :size="17" /></span>
            最近的笔记
          </h2>
          <RouterLink to="/notes">全部笔记</RouterLink>
        </div>
        <div v-if="lastNotes.length" class="notes">
          <RouterLink v-for="n in lastNotes" :key="n.id" class="note" :to="'/notes/' + n.id">
            <b class="ellipsis">{{ n.title }}</b>
            <small class="ellipsis">{{ preview(n.content) || '空白笔记' }}</small>
            <small class="when">
              <span
                v-if="course(n.courseId)"
                class="dot"
                :style="{ background: course(n.courseId)?.color }"
              />
              {{ course(n.courseId)?.name || '' }} {{ ago(n.updatedAt) }}
            </small>
          </RouterLink>
        </div>
        <div v-else class="mini-empty">
          <p>从课件记下的笔记，随时能跳回原页。</p>
          <RouterLink class="btn" to="/notes/new">写一条笔记</RouterLink>
        </div>
      </section>
    </div>
  </main>
</template>
<style scoped>
.home {
  display: grid;
  gap: 1rem;
}
.home > .page-head {
  margin-bottom: 0.25rem;
}
/* 首页抬头：大号问候 + 背景里一枚晨光渐变的周次数字，像撕页日历 */
.hero {
  position: relative;
  min-height: 6rem;
  align-items: center;
  flex-wrap: nowrap;
  gap: 0.5rem;
}
.hero h1 {
  font-size: clamp(1.65rem, 7.2vw, 3.2rem);
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.welcome {
  flex: 1;
  min-width: 0;
}
.welcome .sub {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--ink-2);
}
.desk-art {
  width: min(30%, 9rem);
  margin-right: -0.25rem;
  filter: drop-shadow(0 5px 6px color-mix(in srgb, var(--tone-today) 12%, transparent));
}
.desk-art .sky {
  animation: rise 5s ease-in-out infinite alternate;
}
.desk-art .pencil {
  transform-origin: 43px 61px;
  animation: write 4.8s var(--ease) infinite;
}
@keyframes rise {
  to {
    transform: translateY(-3px);
  }
}
@keyframes write {
  15%,
  30% {
    transform: translate(4px, -1px) rotate(8deg);
  }
  22%,
  42% {
    transform: translate(8px, -2px) rotate(-4deg);
  }
}
.week-mark {
  position: absolute;
  right: 10rem;
  top: 50%;
  transform: translateY(-50%);
  font-size: clamp(6rem, 13vw, 10.5rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.04em;
  color: transparent;
  -webkit-text-stroke: 1.5px color-mix(in srgb, var(--tone-today) 45%, transparent);
  background: linear-gradient(
    165deg,
    color-mix(in srgb, var(--tone-today) 34%, transparent) 10%,
    color-mix(in srgb, var(--tone-notes) 22%, transparent) 45%,
    color-mix(in srgb, var(--tone-library) 10%, transparent) 70%,
    transparent 92%
  );
  -webkit-background-clip: text;
  background-clip: text;
  pointer-events: none;
  user-select: none;
}
.week {
  padding: 0.05rem 0.4rem;
  font-weight: 700;
}
.guide {
  padding: 0.65rem 0.9rem 0.9rem;
  border-color: color-mix(in srgb, var(--tone-today) 26%, var(--line));
  background: linear-gradient(
    110deg,
    color-mix(in srgb, var(--tone-today-soft) 50%, var(--surface)),
    var(--surface) 75%
  );
}
.guide-head {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.4rem;
}
.guide-head h2 {
  font-size: 0.98rem;
}
.guide-head button {
  margin-left: auto;
  margin-right: -0.4rem;
  color: var(--muted);
}
.steps {
  display: grid;
  list-style: none;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.45rem;
}
.steps a {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  min-height: 42px;
  padding: 0.3rem 0.1rem;
  border-radius: var(--r-md);
  background: color-mix(in srgb, var(--tone-soft) 78%, var(--surface));
  color: color-mix(in srgb, var(--tone) 61%, var(--ink));
  font-weight: 600;
  font-size: clamp(0.78rem, 3.35vw, 0.9rem);
  transition: transform 0.22s var(--ease-spring);
}
.steps a:active,
.week-strip a:active {
  transform: scale(0.94);
}
.steps li.done a {
  background: var(--pine-soft);
  color: var(--pine);
}
.week-strip {
  display: grid;
  gap: 0.2rem;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  margin: 0 -0.25rem 0.8rem;
}
.week-strip a {
  display: grid;
  justify-items: center;
  gap: 0.25rem;
  padding: 0.45rem 0 0.4rem;
  color: var(--muted);
  line-height: 1.2;
  border-radius: 0.8rem;
  transition:
    transform 0.25s var(--ease-spring),
    background 0.25s var(--ease);
}
.week-strip a:hover {
  background: var(--tone-soft);
  text-decoration: none;
}
.week-strip b {
  color: var(--ink);
  font-size: 1.08rem;
}
.week-strip a.current {
  background: var(--grad-pine);
  box-shadow: var(--glow-pine);
}
.week-strip .current,
.week-strip .current b {
  color: var(--on-pine);
}
.week-strip span {
  display: flex;
  gap: 3px;
  height: 5px;
}
.week-strip i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}
.week-strip .current i {
  outline: 1px solid var(--on-pine);
}
.top-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(16rem, 1fr);
  gap: 1rem;
}
.bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem;
}
/* 今天的课：左边一条时间轴，每节课在轴上有一颗课程色的圆点 */
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
  background: linear-gradient(var(--line-strong), var(--line-strong)) calc(3.4rem + 0.6rem) 0.9rem /
    1px calc(100% - 1.8rem) no-repeat;
}
.timeline li {
  position: relative;
  display: grid;
  grid-template-columns: 3.4rem minmax(0, 1fr);
  gap: 1.2rem;
  align-items: stretch;
}
.timeline li::after {
  content: '';
  position: absolute;
  left: calc(3.4rem + 0.6rem - 4.5px);
  top: 0.8rem;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 0 3px var(--surface);
}
.timeline li.now::after {
  background: var(--marker);
  box-shadow:
    0 0 0 3px var(--surface),
    0 0 12px 2px color-mix(in srgb, var(--marker) 80%, transparent);
}
.t {
  display: grid;
  align-content: start;
  padding-top: 0.55rem;
  font-size: 1.02rem;
  font-weight: 650;
  line-height: 1.15;
}
.t small {
  font-size: 0.78rem;
  color: var(--muted);
  font-weight: 400;
}
.lesson {
  position: relative;
  display: grid;
  gap: 0.2rem;
  padding: 0.65rem 0.9rem;
  border-radius: var(--r-md);
  background: linear-gradient(
    100deg,
    color-mix(in srgb, var(--c) 16%, var(--surface)),
    color-mix(in srgb, var(--c) 5%, var(--surface))
  );
  box-shadow: inset 3px 0 0 var(--c);
  color: var(--ink);
  text-decoration: none !important;
  transition:
    transform 0.25s var(--ease),
    box-shadow 0.25s;
}
.lesson:hover {
  transform: translateX(3px);
  box-shadow:
    inset 3px 0 0 var(--c),
    0 10px 22px -16px var(--c);
}
.lesson small {
  color: var(--ink-2);
  font-size: 0.82rem;
}
.timeline li.done .lesson {
  opacity: 0.55;
}
.timeline li.now .lesson {
  box-shadow:
    inset 3px 0 0 var(--c),
    0 12px 28px -16px var(--marker);
}
/* 正在上的课：一段荧光笔黄的光沿边框绕行 */
.timeline li.now .lesson {
  --beam-a: var(--marker);
  --beam-b: var(--marker);
  --beam-w: 2px;
  outline: 1px solid color-mix(in srgb, var(--marker) 55%, transparent);
}
.timeline li.now .t {
  color: var(--marker-ink);
}
.now-info {
  display: grid;
  gap: 0.35rem;
  margin-top: 0.2rem;
  justify-items: start;
}
.now-info .progress {
  width: 100%;
}
.now-info .progress i {
  background: var(--marker);
}
.lesson .badge {
  justify-self: start;
  margin-top: 0.15rem;
}
.no-class {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
  color: var(--muted);
  font-size: 0.88rem;
  border-top: 1px dashed var(--line);
  padding-top: 0.55rem;
}
.no-class .link-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  min-height: 2rem;
}
.big {
  font-size: 1.15rem;
  font-weight: 650;
  color: var(--ink);
}
.after {
  margin-top: 0.75rem;
}
.files,
.notes {
  display: grid;
  gap: 0.25rem;
}
.file,
.note {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.55rem 0.6rem;
  margin: 0 -0.6rem;
  border-radius: var(--r-md);
  color: var(--ink);
  text-decoration: none !important;
  min-width: 0;
}
.file:hover,
.note:hover {
  background: var(--surface-2);
}
.type {
  display: grid;
  place-items: center;
  width: 38px;
  height: 46px;
  border-radius: 4px 12px 4px 4px;
  background: linear-gradient(
    200deg,
    color-mix(in srgb, var(--pine) 20%, var(--surface)),
    var(--pine-soft) 60%
  );
  color: var(--pine-ink);
  font: 700 0.68rem var(--font-num);
  flex-shrink: 0;
  box-shadow:
    var(--sheet-edge),
    3px 3px 0 -1px var(--surface-3),
    3px 3px 0 0 var(--line);
  transition: transform 0.3s var(--ease-spring);
}
.file:hover .type {
  transform: rotate(-4deg) translateY(-2px);
}
.type.pptx {
  background: linear-gradient(
    200deg,
    color-mix(in srgb, var(--file-pptx) 26%, var(--surface)),
    color-mix(in srgb, var(--file-pptx) 12%, var(--surface)) 60%
  );
  color: var(--file-pptx);
}
.meta {
  display: grid;
  gap: 0.15rem;
  flex: 1;
  min-width: 0;
}
.meta small,
.note small {
  color: var(--muted);
  font-size: 0.8rem;
}
.meta .progress {
  height: 3px;
  margin-top: 0.15rem;
}
.note {
  display: grid;
  gap: 0.1rem;
}
.note .when {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
}
.note .dot {
  width: 7px;
  height: 7px;
}
.mini-empty {
  display: grid;
  gap: 0.75rem;
  justify-items: start;
  color: var(--muted);
  font-size: 0.9rem;
}
@media (max-width: 900px) {
  .week-mark {
    display: none;
  }
  .top-grid,
  .bottom-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .home {
    grid-template-columns: minmax(0, 1fr);
    padding-top: 0.6rem;
  }
  .hero {
    min-height: 5rem;
  }
  .hero h1 {
    font-size: clamp(1.55rem, 7vw, 2.05rem);
  }
  .card-head {
    margin-bottom: 0.65rem;
  }
  .guide {
    padding: 0.5rem 0.7rem 0.75rem;
  }
  .guide-head button {
    min-height: 32px;
  }
  .card:not(.guide) {
    padding: 0.95rem;
  }
  .lesson {
    overflow-wrap: anywhere;
  }
}
@media (max-width: 360px) {
  .steps a {
    flex-direction: column;
    padding-block: 0.45rem;
  }
  .desk-art {
    width: 26%;
  }
}
</style>
