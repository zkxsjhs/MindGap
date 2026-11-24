<!-- 首页从课程、课件和专注仓库读取真实状态，入口直达上次阅读页。 -->
<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import dayjs from 'dayjs'
import { useScheduleStore } from '../stores/schedule'
import { useFilesStore } from '../stores/files'
import { useNotesStore } from '../stores/notes'
import { getCoursesOn, getWeekIndex, nextCourse } from '../core/schedule'
import FocusCard from '../components/home/FocusCard.vue'
import DeskCover from '../components/home/DeskCover.vue'
import StudyIcon from '../components/base/StudyIcon.vue'
const schedule = useScheduleStore(),
  library = useFilesStore(),
  notes = useNotesStore(),
  now = ref(Date.now())
const today = computed(() => getCoursesOn(now.value, schedule.semester, schedule.courses))
const next = computed(() => nextCourse(now.value, schedule.semester, schedule.courses))
const week = computed(() => getWeekIndex(now.value, schedule.semester.startDate))
const date = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Shanghai',
  }).format(now.value),
)
const recent = computed(() => [...library.files].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt))
const current = computed(() => recent.value[0])
function course(id?: string) {
  return schedule.courses.find((c) => c.id === id)?.name || '自主学习'
}
const lastNotes = computed(() =>
  [...notes.notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3),
)
let handle: ReturnType<typeof setInterval>
onMounted(() => {
  handle = setInterval(() => {
    now.value = Date.now()
  }, 30000)
})
onBeforeUnmount(() => clearInterval(handle))
</script>
<template>
  <main class="page dashboard">
    <header class="page-heading">
      <div>
        <p class="eyebrow">我的学习空间</p>
        <h1>今日书桌</h1>
      </div>
      <span class="date">
        <StudyIcon name="schedule" :size="16" />
        {{ date }}
        <b v-if="week > 0 && week <= schedule.semester.totalWeeks">第 {{ week }} 周</b>
      </span>
    </header>
    <div class="desk-grid">
      <section class="resume">
        <div class="hero-copy">
          <span class="hero-label">
            <StudyIcon name="library" :size="16" />
            最近阅读
          </span>
          <h2>{{ current ? course(current.courseId) : '我的课件' }}</h2>
          <p>{{ current ? current.name : '从第一份课件开始' }}</p>
          <RouterLink
            class="resume-btn"
            :to="current ? '/reader/' + current.id + '?page=' + current.lastPage : '/library'"
          >
            {{ current ? '继续阅读' : '打开课件库' }}
            <StudyIcon name="arrow" :size="16" />
          </RouterLink>
        </div>
        <DeskCover />
      </section>
      <FocusCard />
    </div>
    <div class="lower-grid">
      <section class="panel">
        <header class="section-head">
          <h2>今日课程</h2>
          <RouterLink to="/schedule">完整课表 →</RouterLink>
        </header>
        <div v-for="r in today" :key="r.course.id + r.sessionIdx" class="course-row">
          <div class="time">
            {{ r.startTime }}
            <small>{{ r.endTime }}</small>
          </div>
          <i :style="{ background: r.course.color }" />
          <div>
            <b>{{ r.course.name }}</b>
            <small>{{ r.course.location }} · {{ r.course.teacher }}</small>
          </div>
        </div>
        <p v-if="!today.length" class="empty">
          今天没有课程。
          <RouterLink to="/schedule">查看其他日期</RouterLink>
        </p>
        <p v-if="next" class="next">
          下一节 · {{ dayjs(next.date).format('MM-DD') }} {{ next.startTime }}　{{
            next.course.name
          }}
        </p>
      </section>
      <section class="panel">
        <header class="section-head">
          <h2>最近笔记</h2>
          <RouterLink to="/notes">全部笔记 →</RouterLink>
        </header>
        <RouterLink v-for="n in lastNotes" :key="n.id" class="note-row" :to="'/notes?edit=' + n.id">
          <i><StudyIcon name="notes" /></i>
          <span>
            <b>{{ n.title }}</b>
            <small>
              {{ course(n.courseId) }}
              <template v-if="n.anchor">· 第 {{ n.anchor.page }} 页</template>
            </small>
          </span>
        </RouterLink>
        <p v-if="!lastNotes.length" class="empty">还没有笔记，打开笔记区创建第一条。</p>
      </section>
    </div>
    <section class="panel">
      <header class="section-head">
        <h2>我的课件</h2>
        <RouterLink to="/library">课件库 →</RouterLink>
      </header>
      <div class="file-strip">
        <RouterLink
          v-for="f in recent.slice(0, 4)"
          :key="f.id"
          :to="'/reader/' + f.id + '?page=' + f.lastPage"
        >
          <strong :class="f.type">{{ f.type.toUpperCase() }}</strong>
          <span>
            <b>{{ f.name }}</b>
            <small>{{ course(f.courseId) }} · 上次读到第 {{ f.lastPage }} 页</small>
          </span>
        </RouterLink>
      </div>
    </section>
  </main>
</template>
<style scoped src="../styles/dashboard.css"></style>
