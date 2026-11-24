<!-- 专注页把计时、配置和历史查询分开，统计只读取已保存的记录。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { queryList } from '../core/query'
import { useTimerStore } from '../stores/timer'
import { useScheduleStore } from '../stores/schedule'
import TimerControls from '../components/focus/TimerControls.vue'
import TimerSettingsForm from '../components/focus/TimerSettingsForm.vue'
import FocusChart from '../components/focus/FocusChart.vue'
import ListPager from '../components/notes/ListPager.vue'
const store = useTimerStore()
const courses = useScheduleStore()
const route = useRoute()
const keyword = ref('')
const status = ref('')
const page = ref(1)
const rows = computed(() =>
  queryList(
    store.sessions.filter((row) => !status.value || row.status === status.value),
    {
      keyword: keyword.value,
      fields: ['title'],
      sortBy: 'endedAt',
      order: 'desc',
      page: page.value,
      pageSize: 7,
    },
  ),
)
watch([keyword, status], () => {
  page.value = 1
})
</script>
<template>
  <main class="page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">学习节奏</p>
        <h1>专注书桌</h1>
      </div>
    </header>
    <div class="focus-stack">
      <TimerControls
        :course-id="String(route.query.courseId ?? '') || undefined"
        :file-id="String(route.query.fileId ?? '') || undefined"
      />
      <TimerSettingsForm />
      <FocusChart :sessions="store.sessions" />
      <section class="panel">
        <h2>专注记录</h2>
        <div class="toolbar">
          <label>
            搜索任务
            <input v-model="keyword" placeholder="任务名称" type="search" />
          </label>
          <label>
            结果
            <select v-model="status">
              <option value="">全部</option>
              <option value="completed">已完成</option>
              <option value="abandoned">提前结束</option>
            </select>
          </label>
        </div>
        <ul class="sessions">
          <li v-for="item in rows.list" :key="item.id">
            <div>
              <strong>{{ item.title }}</strong>
              <small>
                {{
                  courses.courses.find((course) => course.id === item.courseId)?.name ?? '自主学习'
                }}
                ·
                {{
                  new Date(item.startedAt).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                }}
              </small>
            </div>
            <span>
              {{ Math.floor(item.actualSeconds / 60) }} 分 {{ item.actualSeconds % 60 }} 秒 ·
              {{ item.status === 'completed' ? '已完成' : '提前结束' }}
            </span>
          </li>
        </ul>
        <p v-if="!rows.total" class="muted">没有匹配记录。完成一分钟以上的专注即可在这里查看。</p>
        <ListPager
          v-bind="{ page: rows.page, pageCount: rows.pageCount, total: rows.total }"
          @change="page = $event"
        />
      </section>
    </div>
  </main>
</template>
<style scoped>
.focus-stack {
  display: grid;
  gap: 1rem;
}
.toolbar label,
.sessions li div {
  display: grid;
  gap: 0.3rem;
}
.sessions {
  list-style: none;
  padding: 0;
}
.sessions li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.7rem;
  flex-wrap: wrap;
  border-bottom: 1px solid #e2e7df;
  padding: 0.75rem 0;
}
.sessions small {
  color: #566858;
}
</style>
