<!-- 专注：大圆环计时 + 今日统计 + 专注时长图 + 按课程分布 + 计时设置 + 历史记录。
     从课件或课程跳转过来时，地址带 ?courseId=&fileId=&title= 自动填好任务。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { queryList } from '../../shell/core/query'
import { summarize, byCourse, formatMinutes } from '../core/stats'
import { useNow } from '../composables/useNow'
import { dateKey } from '../core/scheduleDates'
import { useTimerStore } from '../stores/timer'
import { useScheduleStore } from '../stores/schedule'
import { toastUndo } from '../../shell/services/toast'
import FocusStage from '../components/focus/FocusStage.vue'
import TimerSettingsForm from '../components/focus/TimerSettingsForm.vue'
import FocusChart from '../components/focus/FocusChart.vue'
import ListPager from '../../shell/components/base/ListPager.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import BaseModal from '../../shell/components/base/BaseModal.vue'

const store = useTimerStore()
const schedule = useScheduleStore()
const route = useRoute()
const keyword = ref('')
const status = ref('')
const course = ref('')
const page = ref(1)
const query = (key: string) =>
  typeof route.query[key] === 'string' ? String(route.query[key]) : undefined

const settingsOpen = ref(false)
const now = useNow(30_000)
const today = computed(() => dateKey(now.value))
const stats = computed(() => summarize(store.sessions, Date.parse(today.value)))
const distribution = computed(() => {
  const rows = byCourse(store.sessions)
  const max = Math.max(1, ...rows.map((r) => r.minutes))
  return rows.slice(0, 6).map((r) => ({
    ...r,
    name: schedule.courseName(r.courseId) || (r.courseId ? '已删除的课程' : '未关联课程'),
    color: schedule.courseColor(r.courseId) || 'var(--line-strong)',
    pct: (r.minutes / max) * 100,
  }))
})
const rows = computed(() =>
  queryList(
    store.sessions.filter(
      (row) =>
        (!status.value || row.status === status.value) &&
        (!course.value || row.courseId === course.value),
    ),
    {
      keyword: keyword.value,
      fields: ['title'],
      sortBy: 'endedAt',
      order: 'desc',
      page: page.value,
      pageSize: 8,
    },
  ),
)
watch([keyword, status, course], () => {
  page.value = 1
})
function when(ms: number) {
  return new Date(ms).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
function duration(seconds: number) {
  const m = Math.floor(seconds / 60)
  return m >= 1 ? m + ' 分钟' : seconds + ' 秒'
}
function remove(id: string) {
  const removed = store.removeSession(id)
  if (removed)
    toastUndo('已删除这条记录', () => store.restoreSession(removed.session, removed.index))
}
</script>
<template>
  <main class="page focus-page">
    <header class="page-head">
      <div>
        <h1>专注</h1>
        <p class="sub">
          专注 {{ store.settings.focusMinutes }} 分钟，短休
          {{ store.settings.shortBreakMinutes }} 分钟
        </p>
      </div>
      <button class="btn" @click="settingsOpen = true">
        <StudyIcon name="settings" :size="16" />
        计时设置
      </button>
    </header>

    <FocusStage :course-id="query('courseId')" :file-id="query('fileId')" :title="query('title')" />

    <div class="stats-strip">
      <div data-tone="focus">
        <span>今天</span>
        <b class="num">{{ formatMinutes(stats.todayMinutes) }}</b>
      </div>
      <div data-tone="today">
        <span>今天完成</span>
        <b class="num">{{ stats.todayCount }} 个番茄</b>
      </div>
      <div data-tone="schedule">
        <span>最近 7 天</span>
        <b class="num">{{ formatMinutes(stats.weekMinutes) }}</b>
      </div>
      <div data-tone="snippets">
        <span>连续专注</span>
        <b class="num">{{ stats.streakDays }} 天</b>
      </div>
    </div>

    <div class="grid">
      <div class="col">
        <section class="card">
          <div class="card-head">
            <h2>
              <span class="tile"><StudyIcon name="history" :size="16" /></span>
              专注记录
            </h2>
            <span class="small muted">满 1 分钟自动记录</span>
          </div>
          <div class="filters">
            <label class="field search">
              <span class="sr-only">搜索任务</span>
              <input v-model="keyword" type="search" placeholder="搜索任务名称" />
            </label>
            <label class="field">
              <span class="sr-only">课程</span>
              <select v-model="course">
                <option value="">全部课程</option>
                <option v-for="c in schedule.courses" :key="c.id" :value="c.id">
                  {{ c.name }}
                </option>
              </select>
            </label>
            <div class="seg" role="group" aria-label="结果">
              <button :aria-pressed="status === ''" @click="status = ''">全部</button>
              <button :aria-pressed="status === 'completed'" @click="status = 'completed'">
                完成
              </button>
              <button :aria-pressed="status === 'abandoned'" @click="status = 'abandoned'">
                提前结束
              </button>
            </div>
          </div>
          <ul v-if="rows.total" class="sessions">
            <li v-for="item in rows.list" :key="item.id">
              <span
                class="bar"
                :style="{ background: schedule.courseColor(item.courseId) || 'var(--line-strong)' }"
              />
              <div class="info">
                <b class="ellipsis">{{ item.title }}</b>
                <small>
                  {{ when(item.startedAt) }}
                  <template v-if="schedule.courseName(item.courseId)">
                    　{{ schedule.courseName(item.courseId) }}
                  </template>
                </small>
              </div>
              <span class="dur num">{{ duration(item.actualSeconds) }}</span>
              <span class="badge" :class="item.status === 'completed' ? 'pine' : ''">
                {{ item.status === 'completed' ? '完成' : '提前结束' }}
              </span>
              <button
                class="btn ghost icon sm del"
                :aria-label="'删除记录 ' + item.title"
                @click="remove(item.id)"
              >
                <StudyIcon name="trash" :size="15" />
              </button>
            </li>
          </ul>
          <div v-else class="empty">
            <span class="empty-icon"><StudyIcon name="focus" :size="24" /></span>
            <p>
              {{
                store.sessions.length
                  ? '没有符合筛选条件的记录。'
                  : '完成第一个番茄后，记录会出现在这里。'
              }}
            </p>
          </div>
          <ListPager
            :page="rows.page"
            :page-count="rows.pageCount"
            :total="rows.total"
            @change="page = $event"
          />
        </section>
      </div>
      <div class="col">
        <FocusChart :sessions="store.sessions" />
        <section v-if="distribution.length" class="card">
          <div class="card-head">
            <h2>
              <span class="tile" data-tone="library"><StudyIcon name="tag" :size="16" /></span>
              按课程
            </h2>
          </div>
          <ul class="dist">
            <li v-for="d in distribution" :key="d.courseId">
              <span class="name ellipsis">
                <span class="dot" :style="{ background: d.color }" />
                {{ d.name }}
              </span>
              <span class="track"><i :style="{ width: d.pct + '%', background: d.color }" /></span>
              <span class="num">{{ formatMinutes(d.minutes) }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
    <BaseModal v-if="settingsOpen" title="计时设置" @close="settingsOpen = false">
      <TimerSettingsForm @saved="settingsOpen = false" />
    </BaseModal>
  </main>
</template>
<style scoped>
.focus-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
}
.focus-page > .page-head {
  margin-bottom: 0.25rem;
  align-items: center;
}
.stats-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--sheet-edge), var(--shadow-sheet);
  overflow: hidden;
}
.stats-strip div {
  display: grid;
  gap: 0.1rem;
  padding: 0.85rem 1.1rem;
  background: linear-gradient(
    160deg,
    color-mix(in srgb, var(--tone-soft) 85%, transparent),
    transparent 75%
  );
}
.stats-strip div + div {
  border-left: 1px solid var(--line);
}
.stats-strip span {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  color: var(--muted);
}
.stats-strip span::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: var(--tone);
  transform: rotate(45deg);
}
.stats-strip b {
  color: color-mix(in srgb, var(--tone) 72%, var(--ink));
  font-family: var(--font-num);
  font-size: 1.6rem;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.01em;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}
.col {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
.filters .search {
  flex: 1 1 10rem;
}
.filters .field:not(.search) {
  flex: 0 1 9rem;
}
.sessions {
  list-style: none;
  margin: 0;
  padding: 0;
}
.sessions li {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--line);
}
.sessions .bar {
  width: 4px;
  align-self: stretch;
  border-radius: 4px;
}
.info {
  display: grid;
  flex: 1;
  min-width: 0;
}
.info small {
  color: var(--muted);
  font-size: 0.78rem;
}
.dur {
  font-weight: 650;
  white-space: nowrap;
}
.del {
  opacity: 0.5;
}
.sessions li:hover .del,
.del:focus-visible {
  opacity: 1;
}
.dist {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.55rem;
}
.dist li {
  display: grid;
  grid-template-columns: 7rem minmax(0, 1fr) auto;
  gap: 0.6rem;
  align-items: center;
  font-size: 0.86rem;
}
.dist .name {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.track {
  height: 8px;
  border-radius: 4px;
  background: var(--surface-3);
  overflow: hidden;
}
.track i {
  display: block;
  height: 100%;
  border-radius: 4px;
}
@media (max-width: 980px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 640px) {
  .focus-page > .page-head {
    column-gap: 0.4rem;
  }
  .page-head .sub {
    font-size: 0.85rem;
  }
  .page-head .btn {
    padding-inline: 0.65rem;
    font-size: 0.85rem;
  }
  .stats-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .stats-strip div {
    padding: 0.8rem;
  }
  .stats-strip b {
    font-size: clamp(1.05rem, 5vw, 1.36rem);
    overflow-wrap: anywhere;
  }
  .stats-strip div:nth-child(3) {
    border-left: 0;
  }
  .stats-strip div:nth-child(n + 3) {
    border-top: 1px solid var(--line);
  }
  .sessions li {
    gap: 0.42rem;
  }
  .sessions .badge {
    white-space: nowrap;
    font-size: 0.72rem;
  }
  .info small {
    overflow-wrap: anywhere;
  }
  .filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
  }
  .filters .seg {
    grid-column: 1/-1;
  }
  .filters .seg button {
    flex: 1;
  }
}
</style>
