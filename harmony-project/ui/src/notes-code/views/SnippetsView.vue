<!-- 代码库：左边按语言、课程、收藏筛选，右边看详情或编辑。
     /snippets/new 新建，/snippets/:id 查看，/snippets/:id?edit=1 编辑；?course= 只看某门课。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { queryList } from '../../shell/core/query'
import { relativeTime } from '../../timeline/core/time'
import { useSnippetsStore } from '../stores/snippets'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { toastUndo, toast } from '../../shell/services/toast'
import { useNow } from '../../timeline/composables/useNow'
import type { Snippet } from '../../shell/types/models'
import ListPager from '../../shell/components/base/ListPager.vue'
import SnippetForm from '../components/snippets/SnippetForm.vue'
import SnippetDetail from '../components/snippets/SnippetDetail.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'

const route = useRoute()
const router = useRouter()
const store = useSnippetsStore()
const schedule = useScheduleStore()
const now = useNow(30_000)

const keyword = ref('')
const language = ref('')
const course = ref(
  typeof route.query.course === 'string' && !route.params.id ? route.query.course : '',
)
const starred = ref(false)
const sort = ref<'updatedAt' | 'useCount' | 'title'>('updatedAt')
const page = ref(1)

const routeId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const isNew = computed(() => routeId.value === 'new')
const current = computed(() => store.snippets.find((s) => s.id === routeId.value))
const editing = computed(() => isNew.value || (!!current.value && route.query.edit === '1'))

const languageStats = computed(() => {
  const count = new Map<string, number>()
  for (const s of store.snippets) count.set(s.language, (count.get(s.language) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1])
})
const filtered = computed(() => {
  const list = store.snippets.filter(
    (s) =>
      (!language.value || s.language === language.value) &&
      (!course.value || (course.value === '-' ? !s.courseId : s.courseId === course.value)) &&
      (!starred.value || s.starred),
  )
  const key = sort.value
  return list.sort((a, b) =>
    key === 'title'
      ? a.title.localeCompare(b.title, 'zh-CN', { numeric: true })
      : b[key] - a[key] || b.updatedAt - a.updatedAt,
  )
})
const rows = computed(() =>
  queryList(filtered.value, {
    keyword: keyword.value,
    fields: ['title', 'description', 'code', 'tags', 'language'],
    page: page.value,
    pageSize: 14,
  }),
)
watch([keyword, language, course, starred, sort], () => (page.value = 1))
watch(
  () => route.query.course,
  (value) => {
    if (typeof value === 'string' && !routeId.value) course.value = value
  },
)

function preview(s: Snippet) {
  if (s.description) return s.description.replace(/[#>*`_[\]]/g, '').split('\n')[0]
  return (
    s.code
      .split('\n')
      .find((line) => line.trim())
      ?.trim() ?? ''
  )
}
function create() {
  void router.push({
    path: '/snippets/new',
    query: course.value && course.value !== '-' ? { course: course.value } : undefined,
  })
}
function onSave(snippet: Snippet) {
  const existed = store.snippets.some((s) => s.id === snippet.id)
  store.saveSnippet(snippet)
  toast(existed ? '已保存修改' : '已存入代码库', { tone: 'success' })
  void router.replace({ path: '/snippets/' + snippet.id })
}
function cancel() {
  if (current.value) void router.replace({ path: '/snippets/' + current.value.id })
  else void router.push({ path: '/snippets' })
}
function remove(snippet: Snippet) {
  const removed = store.removeSnippet(snippet.id)
  void router.push({ path: '/snippets' })
  if (removed)
    toastUndo('已删除「' + removed.title + '」', () => {
      store.saveSnippet(removed)
      void router.push({ path: '/snippets/' + removed.id })
    })
}
function clearFilters() {
  keyword.value = ''
  language.value = ''
  course.value = ''
  starred.value = false
}
</script>

<template>
  <main class="page snippets-page" :class="{ opened: !!routeId }">
    <aside class="list-pane card" aria-label="代码片段列表">
      <div class="list-head">
        <div>
          <h1>代码库</h1>
          <p class="sub muted small">
            {{
              store.snippets.length
                ? '共 ' + store.snippets.length + ' 段代码'
                : '常用的模板、实验代码和易错写法'
            }}
          </p>
        </div>
        <button class="btn primary sm" @click="create">
          <StudyIcon name="plus" :size="15" />
          新建
        </button>
      </div>

      <template v-if="store.snippets.length">
        <div class="search-row">
          <label class="search">
            <StudyIcon name="search" :size="15" />
            <input
              v-model="keyword"
              type="search"
              placeholder="搜索标题、代码、标签"
              aria-label="搜索代码片段"
            />
          </label>
        </div>
        <div class="chips" role="group" aria-label="按语言筛选">
          <button
            class="chip"
            :aria-pressed="!language && !starred"
            @click="((language = ''), (starred = false))"
          >
            全部
          </button>
          <button class="chip" :aria-pressed="starred" @click="starred = !starred">
            <StudyIcon name="star" :size="13" />
            收藏
          </button>
          <button
            v-for="[name, count] in languageStats"
            :key="name"
            class="chip"
            :aria-pressed="language === name"
            @click="language = language === name ? '' : name"
          >
            {{ name }}
            <span class="count">{{ count }}</span>
          </button>
        </div>
        <div class="filters">
          <select v-model="course" aria-label="按课程筛选">
            <option value="">全部课程</option>
            <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
            <option value="-">未关联课程</option>
          </select>
          <select v-model="sort" aria-label="排序">
            <option value="updatedAt">最近更新</option>
            <option value="useCount">最常复制</option>
            <option value="title">按标题</option>
          </select>
        </div>

        <ul v-if="rows.total" class="snippet-list">
          <li v-for="s in rows.list" :key="s.id">
            <RouterLink
              :to="'/snippets/' + s.id"
              class="snippet-item"
              :class="{ active: s.id === routeId }"
            >
              <span class="item-top">
                <b class="ellipsis">{{ s.title }}</b>
                <StudyIcon v-if="s.starred" name="star" :size="13" class="star" />
              </span>
              <code class="line ellipsis">{{ preview(s) }}</code>
              <span class="item-meta">
                <span class="lang">{{ s.language }}</span>
                <span v-if="schedule.courseName(s.courseId)" class="course">
                  <i class="dot" :style="{ background: schedule.courseColor(s.courseId) }" />
                  {{ schedule.courseName(s.courseId) }}
                </span>
                <span class="spacer" />
                <span class="muted">
                  {{ s.useCount ? '复制 ' + s.useCount + ' 次 · ' : ''
                  }}{{ relativeTime(s.updatedAt, now) }}
                </span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <div v-else class="empty compact">
          <p>没有符合条件的代码</p>
          <button class="btn sm" @click="clearFilters">清除搜索和筛选</button>
        </div>
        <ListPager
          v-if="rows.pageCount > 1"
          v-bind="{ page: rows.page, pageCount: rows.pageCount, total: rows.total }"
          unit="段"
          class="pager-slim"
          @change="page = $event"
        />
      </template>
      <div v-else class="empty compact first">
        <span class="empty-icon"><StudyIcon name="snippets" :size="26" /></span>
        <p><b>代码库还是空的</b></p>
        <p class="muted small">
          把实验课写过的代码、算法模板、容易写错的语法存进来，以后一搜就有，还能在笔记里引用。
        </p>
        <button class="btn primary mobile-create" @click="create">
          <StudyIcon name="plus" :size="16" />
          存第一段代码
        </button>
      </div>
    </aside>

    <section class="detail-pane card">
      <SnippetForm
        v-if="editing"
        :key="current?.id ?? 'new'"
        :snippet="current"
        :course-id="typeof route.query.course === 'string' ? route.query.course : ''"
        @save="onSave"
        @cancel="cancel"
      />
      <SnippetDetail
        v-else-if="current"
        :key="current.id"
        :snippet="current"
        @edit="router.replace({ path: '/snippets/' + current.id, query: { edit: '1' } })"
        @remove="remove(current)"
        @back="router.push('/snippets')"
      />
      <div v-else-if="routeId" class="empty">
        <span class="empty-icon"><StudyIcon name="alert" :size="26" /></span>
        <h2>找不到这段代码</h2>
        <p class="muted">它可能已经被删除，或者链接不完整。</p>
        <RouterLink class="btn" to="/snippets">回到代码库</RouterLink>
      </div>
      <div v-else class="empty">
        <span class="empty-icon"><StudyIcon name="snippets" :size="26" /></span>
        <h2>{{ store.snippets.length ? '选一段代码查看' : '存下第一段代码' }}</h2>
        <p class="muted">粘贴代码会自动识别语言，也可以直接导入 .cpp、.py、.java 等文件。</p>
        <button class="btn primary" @click="create">
          <StudyIcon name="plus" :size="15" />
          新建代码片段
        </button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.snippets-page {
  max-width: 1480px;
  height: calc(100dvh - var(--topbar-h));
  display: grid;
  grid-template-columns: minmax(290px, 360px) minmax(0, 1fr);
  gap: 1rem;
  padding-bottom: 1rem;
}
.card {
  padding: 0;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}
.list-pane {
  display: flex;
  flex-direction: column;
}
.list-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 1rem 1rem 0.6rem;
}
.list-head h1 {
  font-size: 1.3rem;
}
.sub {
  margin-top: 0.15rem;
}
.search-row {
  padding: 0 1rem 0.55rem;
}
.search {
  position: relative;
  display: flex;
  align-items: center;
}
.search :deep(svg) {
  position: absolute;
  left: 0.65rem;
  color: var(--muted);
  pointer-events: none;
}
.search input {
  min-height: 36px;
  padding-left: 2rem;
  background: var(--surface-2);
}
.chips {
  display: flex;
  gap: 0.3rem;
  padding: 0 1rem 0.55rem;
  overflow-x: auto;
  scrollbar-width: none;
}
.chips .chip {
  min-height: 28px;
  padding: 0.1rem 0.6rem;
  font-size: 0.8rem;
}
.count {
  color: var(--muted);
  font-size: 0.74rem;
}
.filters {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
  padding: 0 1rem 0.7rem;
}
.filters select {
  min-height: 34px;
  padding: 0.25rem 0.5rem;
  font-size: 0.85rem;
}
.snippet-list {
  flex: 1;
  overflow: auto;
  list-style: none;
  margin: 0;
  padding: 0.35rem 0.5rem 0.5rem;
  border-top: 1px solid var(--line);
}
li + li {
  border-top: 1px solid var(--line);
}
li:has(.active) + li,
li:has(+ li .active) {
  border-color: transparent;
}
.snippet-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.3rem;
  padding: 0.7rem 0.65rem;
  border-radius: var(--r-md);
  color: var(--ink);
  text-decoration: none;
}
.snippet-item:hover {
  background: var(--surface-2);
  text-decoration: none;
}
.snippet-item.active {
  background: linear-gradient(
    90deg,
    var(--tone-soft),
    color-mix(in srgb, var(--tone-soft) 35%, var(--surface))
  );
  box-shadow: inset 3px 0 0 var(--tone);
}
.item-top {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.item-top b {
  flex: 1;
  font-size: 0.95rem;
}
.star {
  color: var(--marker-ink);
  flex-shrink: 0;
}
.line {
  display: block;
  font-family: var(--font-code);
  font-size: 0.78rem;
  color: var(--ink-2);
  padding: 0.25rem 0.45rem;
  border-radius: var(--r-sm);
  background: var(--surface-2);
}
.active .line {
  background: color-mix(in srgb, var(--surface) 60%, transparent);
}
.item-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.76rem;
  min-width: 0;
}
.lang {
  font-family: var(--font-code);
  font-weight: 600;
  font-size: 0.72rem;
  padding: 0 0.4rem;
  border-radius: 4px;
  background: var(--surface-3);
  color: var(--ink-2);
}
.course {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.course .dot {
  width: 7px;
  height: 7px;
}
.item-meta .muted {
  white-space: nowrap;
}
.pager-slim {
  margin: 0;
  padding: 0.5rem 1rem;
  border-top: 1px solid var(--line);
}
.empty.compact {
  padding: 2rem 1rem;
  border-top: 1px solid var(--line);
}
.empty.first {
  flex: 1;
  align-content: center;
}
.detail-pane {
  display: flex;
  flex-direction: column;
  overflow: auto;
}
.detail-pane > .empty {
  flex: 1;
  align-content: center;
}
.mobile-create {
  display: none;
}

@media (max-width: 899px) {
  .snippets-page {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
    min-height: calc(100dvh - var(--topbar-h));
  }
  .snippets-page.opened .list-pane,
  .snippets-page:not(.opened) .detail-pane {
    display: none;
  }
  .list-pane {
    min-height: 60dvh;
  }
  .mobile-create {
    display: inline-flex;
    margin-top: 0.75rem;
  }
  .snippet-list {
    overflow: visible;
  }
  .detail-pane {
    min-height: calc(100dvh - var(--topbar-h) - 2.5rem);
  }
}
@media (max-width: 639px) {
  .snippets-page {
    padding: 0.6rem 0.6rem calc(5.5rem + env(safe-area-inset-bottom));
  }
  .detail-pane {
    height: calc(100dvh - var(--topbar-h) - 6.1rem - env(safe-area-inset-bottom));
    min-height: 17rem;
    scroll-padding-bottom: 4rem;
  }
}
</style>
