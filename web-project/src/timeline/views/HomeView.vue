<!-- 今日：今天的课和「现在」的位置、番茄专注、继续阅读和最近笔记。第一次使用时显示上手步骤。 -->
<script setup lang="ts">
import { plainText } from '../../notes-code-ai/core/markdown/plain'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useScheduleStore } from '../stores/schedule'
import { useFilesStore } from '../../courseware/stores/files'
import { useNotesStore } from '../../notes-code-ai/stores/notes'
import { useSettingsStore } from '../../shell/stores/settings'
import { getWeekIndex, nextCourse, semesterPhase, todayStatus } from '../core/schedule'
import { dateKey, addDays } from '../core/scheduleDates'
import { aiStatus } from '../../notes-code-ai/ai/provider'
import { openAi } from '../../notes-code-ai/services/aiBus'
import { useNow } from '../composables/useNow'
import FocusCard from '../components/home/FocusCard.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import { currentUser } from '../../shell/services/users'

const router = useRouter()
const schedule = useScheduleStore()
const files = useFilesStore()
const notes = useNotesStore()
const settings = useSettingsStore()
const now = useNow(30_000)

const hour = computed(() =>
  Number(
    new Date(now.value).toLocaleString('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Shanghai',
    }),
  ),
)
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
  status.value.upcoming
    ? null
    : nextCourse(addDays(dateKey(now.value), 1), schedule.semester, schedule.courses),
)
const minute = computed(() => {
  const d = new Date(now.value + 8 * 3_600_000)
  return d.getUTCHours() * 60 + d.getUTCMinutes()
})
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
    label: '设置开学日期和作息时间',
    action: '去设置',
    to: '/schedule?setup=1',
  },
  {
    done: schedule.courses.length > 0,
    label: '添加第一门课程',
    action: '添加课程',
    to: '/schedule?add=1',
  },
  {
    done: files.files.length > 0,
    label: '导入一份课件',
    action: '导入课件',
    to: '/library?import=1',
  },
  {
    done: aiStatus(settings.ai) !== 'off',
    label: '连接你自己的 AI',
    action: '去连接',
    to: '/settings?section=ai',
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
      <div>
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
    </header>

    <section v-if="showGuide" class="guide card">
      <div class="guide-head">
        <div>
          <h2>开始使用 MindGap</h2>
          <p class="small muted">
            完成这几步，课表、课件和 AI 就能连在一起用。已完成 {{ doneCount }} / {{ steps.length }}
          </p>
        </div>
        <button class="btn ghost sm" @click="settings.guideDismissed = true">不再显示</button>
      </div>
      <ol class="steps">
        <li v-for="(s, i) in steps" :key="i" :class="{ done: s.done }">
          <span class="tick num">
            <StudyIcon v-if="s.done" name="check" :size="15" :stroke="2.4" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <span class="label">{{ s.label }}</span>
          <button v-if="!s.done" class="btn sm" @click="router.push(s.to)">{{ s.action }}</button>
        </li>
      </ol>
    </section>

    <div class="top-grid">
      <section class="card today tape" data-tone="schedule">
        <div class="card-head">
          <h2>
            <span class="tile"><StudyIcon name="schedule" :size="17" /></span>
            今天的课
          </h2>
          <RouterLink to="/schedule">课程表</RouterLink>
        </div>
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
            <p>课表还是空的。添加课程后，这里会按时间列出今天的课，并标出正在上的那一节。</p>
            <RouterLink class="btn primary" to="/schedule?add=1">添加课程</RouterLink>
          </template>
          <template v-else>
            <p class="big">今天没有课</p>
            <p v-if="next" class="muted">
              下一节：{{ nextDayLabel(next.date) }} {{ next.startTime }}　
              <b :style="{ color: next.course.color }">{{ next.course.name }}</b>
            </p>
          </template>
        </div>
        <p
          v-if="status.rows.length && !status.current && !status.upcoming && next"
          class="after muted small"
        >
          今天的课都上完了。下一节：{{ nextDayLabel(next.date) }} {{ next.startTime }}
          {{ next.course.name }}
        </p>
      </section>
      <FocusCard />
    </div>

    <div class="bottom-grid">
      <section class="card" data-tone="library">
        <div class="card-head">
          <h2>
            <span class="tile"><StudyIcon name="library" :size="17" /></span>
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
          <p>导入 PDF 或 PPTX 课件后，可以在这里接着上次的页码读下去。</p>
          <RouterLink class="btn" to="/library?import=1">导入课件</RouterLink>
        </div>
      </section>
      <section class="card" data-tone="notes">
        <div class="card-head">
          <h2>
            <span class="tile"><StudyIcon name="notes" :size="17" /></span>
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
          <p>阅读课件时可以把笔记钉在某一页，之后从笔记一点就回到原页。</p>
          <RouterLink class="btn" to="/notes/new">写一条笔记</RouterLink>
        </div>
      </section>
    </div>

    <button v-if="aiStatus(settings.ai) !== 'off'" class="ask card" @click="openAi()">
      <span class="tile ai"><StudyIcon name="ai" :size="19" /></span>
      <span>有问题想问？AI 助手会结合你正在看的课件、笔记或代码来回答。</span>
      <StudyIcon name="arrow" :size="18" />
    </button>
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
  min-height: 7.5rem;
  padding-top: 0.75rem;
  align-items: center;
}
.hero h1 {
  font-size: clamp(2.1rem, 4.2vw, 3.2rem);
}
.week-mark {
  position: absolute;
  right: 0.5rem;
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
  margin-left: 0.6rem;
  padding: 0.05rem 0.4rem;
  font-weight: 700;
}
.guide {
  border-color: color-mix(in srgb, var(--marker) 60%, var(--line));
}
.guide-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  margin-bottom: 0.8rem;
}
.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
  gap: 0.5rem;
}
.steps li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.7rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
}
.steps .label {
  flex: 1;
  font-size: 0.9rem;
  font-weight: 550;
}
.tick {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  font-size: 0.8rem;
  color: var(--muted);
  flex-shrink: 0;
}
.steps li.done .tick {
  background: var(--pine);
  border-color: var(--pine);
  color: var(--on-pine);
}
.steps li.done .label {
  color: var(--muted);
  text-decoration: line-through;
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
  display: grid;
  gap: 0.6rem;
  justify-items: start;
  padding: 0.5rem 0;
  color: var(--ink-2);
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
.ask {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  text-align: left;
  color: var(--ink-2);
  cursor: pointer;
  background:
    radial-gradient(60% 160% at 0% 50%, var(--tone-ai-soft), transparent 70%), var(--surface);
}
.ask:hover {
  border-color: color-mix(in srgb, var(--tone-ai) 40%, var(--line));
}
.ask .tile {
  width: 38px;
  height: 38px;
  border-radius: 12px;
}
.ask > svg {
  color: var(--tone-ai);
  transition: transform 0.3s var(--ease-spring);
}
.ask:hover > svg {
  transform: translateX(4px);
}
.ask > span:not(.tile) {
  flex: 1;
}
@media (max-width: 900px) {
  .top-grid,
  .bottom-grid {
    grid-template-columns: 1fr;
  }
}
</style>
