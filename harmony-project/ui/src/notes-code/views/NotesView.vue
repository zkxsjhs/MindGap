<!-- 笔记区：左边是可搜索、可筛选的列表，右边是编辑器。窄屏时列表和编辑器分两屏显示。
     /notes/new?course=&fileId=&page= 新建笔记（可以带上课程和课件页），/notes/:id 打开某条笔记。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { queryList } from '../../shell/core/query'
import { plainText } from '../core/markdown/plain'
import { relativeTime } from '../../timeline/core/time'
import { useNotesStore } from '../stores/notes'
import { useFilesStore } from '../../courseware/stores/files'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { toastUndo } from '../../shell/services/toast'
import { useNow } from '../../timeline/composables/useNow'
import type { Note, NoteAnchor } from '../../shell/types/models'
import ListPager from '../../shell/components/base/ListPager.vue'
import NoteEditor from '../components/notes/NoteEditor.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'

const route = useRoute()
const router = useRouter()
const store = useNotesStore()
const files = useFilesStore()
const schedule = useScheduleStore()
const now = useNow(30_000)

const keyword = ref('')
const course = ref(
  typeof route.query.course === 'string' && !route.params.id ? route.query.course : '',
)
const tag = ref('')
const sort = ref<'updatedAt' | 'createdAt' | 'oldest' | 'title'>('updatedAt')
const page = ref(1)
const showFilters = ref(!!course.value)

const routeId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const isNew = computed(() => routeId.value === 'new')
const current = computed(() => store.notes.find((n) => n.id === routeId.value))
// 新建笔记先在本地生成 id；第一次保存后地址换成 /notes/<id>，编辑器不会重建
const newId = ref(crypto.randomUUID())
watch(isNew, (value) => {
  if (value) newId.value = crypto.randomUUID()
})
const editorKey = computed(() => current.value?.id ?? (isNew.value ? newId.value : ''))
const draftCourse = computed(() =>
  typeof route.query.course === 'string' ? route.query.course : '',
)
const draftAnchor = computed<NoteAnchor | undefined>(() => {
  const fileId = route.query.fileId
  const p = Number(route.query.page)
  return typeof fileId === 'string' && fileId && p >= 1
    ? { fileId, page: Math.floor(p) }
    : undefined
})

const draftContent = computed(() =>
  typeof route.query.snippet === 'string' && route.query.snippet
    ? '[[snippet:' + route.query.snippet + ']]\n\n'
    : '',
)

const allTags = computed(() => {
  const count = new Map<string, number>()
  for (const n of store.notes) for (const t of n.tags) count.set(t, (count.get(t) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t)
})
const filtered = computed(() => {
  const list = store.notes.filter(
    (n) =>
      (!course.value || (course.value === '-' ? !n.courseId : n.courseId === course.value)) &&
      (!tag.value || n.tags.includes(tag.value)),
  )
  const key = sort.value
  list.sort((a, b) =>
    key === 'title'
      ? a.title.localeCompare(b.title, 'zh-CN', { numeric: true })
      : key === 'oldest'
        ? a.createdAt - b.createdAt
        : b[key] - a[key],
  )
  // 置顶的笔记始终排在最前（排序是稳定的，置顶内部仍按所选方式排列）
  return list.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
})
const rows = computed(() =>
  queryList(filtered.value, {
    keyword: keyword.value,
    fields: ['title', 'content', 'tags'],
    page: page.value,
    pageSize: 14,
  }),
)
const filterCount = computed(() => Number(!!course.value) + Number(!!tag.value))
watch([keyword, course, tag, sort], () => (page.value = 1))
watch(
  () => route.query.course,
  (value) => {
    if (typeof value === 'string' && !routeId.value) {
      course.value = value
      showFilters.value = true
    }
  },
)

function excerpt(note: Note) {
  const text = plainText(note.content)
  return text.length > 80 ? text.slice(0, 80) + '…' : text
}
function anchorName(note: Note) {
  if (!note.anchor) return ''
  return files.files.some((f) => f.id === note.anchor!.fileId)
    ? '第 ' + note.anchor.page + ' 页'
    : ''
}

function create() {
  const query = course.value && course.value !== '-' ? { course: course.value } : undefined
  void router.push({ path: '/notes/new', query })
}
function onSave(note: Note) {
  const existed = store.notes.some((n) => n.id === note.id)
  store.saveNote(note)
  if (!existed && isNew.value) void router.replace({ path: '/notes/' + note.id })
}
function onRemove(note: Note) {
  const removed = store.removeNote(note.id)
  void router.push({ path: '/notes' })
  if (!removed) return
  toastUndo('已删除「' + removed.title + '」', () => {
    store.saveNote(removed)
    void router.push({ path: '/notes/' + removed.id })
  })
}
function clearFilters() {
  keyword.value = ''
  course.value = ''
  tag.value = ''
}
</script>

<template>
  <main class="page notes-page" :class="{ opened: !!routeId }">
    <aside class="list-pane card" aria-label="笔记列表">
      <div class="list-head">
        <div>
          <h1>笔记</h1>
          <p class="sub muted small">
            {{ store.notes.length ? '共 ' + store.notes.length + ' 篇' : '记下课堂上的重点' }}
          </p>
        </div>
        <button class="btn primary sm" @click="create">
          <StudyIcon name="plus" :size="15" />
          新建
        </button>
      </div>

      <template v-if="store.notes.length">
        <div class="search-row">
          <label class="search">
            <StudyIcon name="search" :size="15" />
            <input
              v-model="keyword"
              type="search"
              placeholder="搜索标题、正文、标签"
              aria-label="搜索笔记"
            />
          </label>
          <button
            class="btn ghost icon sm"
            :class="{ on: showFilters || filterCount }"
            :aria-expanded="showFilters"
            aria-label="筛选与排序"
            title="筛选与排序"
            @click="showFilters = !showFilters"
          >
            <StudyIcon name="filter" :size="16" />
            <span v-if="filterCount" class="badge-dot">{{ filterCount }}</span>
          </button>
        </div>
        <div v-if="showFilters" class="filters">
          <select v-model="course" aria-label="按课程筛选">
            <option value="">全部课程</option>
            <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
            <option value="-">未关联课程</option>
          </select>
          <select v-model="tag" aria-label="按标签筛选">
            <option value="">全部标签</option>
            <option v-for="t in allTags" :key="t" :value="t">#{{ t }}</option>
          </select>
          <select v-model="sort" aria-label="排序">
            <option value="updatedAt">最近编辑的在前</option>
            <option value="createdAt">最近创建的在前</option>
            <option value="oldest">最早创建的在前</option>
            <option value="title">按标题</option>
          </select>
        </div>

        <ul v-if="rows.total" class="note-list">
          <li v-for="n in rows.list" :key="n.id">
            <RouterLink
              :to="'/notes/' + n.id"
              class="note-item"
              :class="{ active: n.id === routeId }"
            >
              <span class="item-top">
                <StudyIcon v-if="n.pinned" name="pin" :size="13" class="pin" />
                <b class="ellipsis">{{ n.title }}</b>
                <time class="small muted">{{ relativeTime(n.updatedAt, now) }}</time>
              </span>
              <span class="excerpt small">{{ excerpt(n) || '（空白笔记）' }}</span>
              <span class="item-meta small">
                <span v-if="schedule.courseName(n.courseId)" class="course">
                  <i class="dot" :style="{ background: schedule.courseColor(n.courseId) }" />
                  {{ schedule.courseName(n.courseId) }}
                </span>
                <span v-if="anchorName(n)" class="muted">
                  <StudyIcon name="file" :size="12" />
                  {{ anchorName(n) }}
                </span>
                <span v-for="t in n.tags.slice(0, 3)" :key="t" class="muted">#{{ t }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <div v-else class="empty compact">
          <p>没有符合条件的笔记</p>
          <button class="btn sm" @click="clearFilters">清除搜索和筛选</button>
        </div>
        <ListPager
          v-if="rows.pageCount > 1"
          v-bind="{ page: rows.page, pageCount: rows.pageCount, total: rows.total }"
          unit="篇"
          class="pager-slim"
          @change="page = $event"
        />
      </template>
      <div v-else class="empty compact first">
        <span class="empty-icon"><StudyIcon name="notes" :size="26" /></span>
        <p><b>还没有笔记</b></p>
        <p class="muted small">
          可以在这里随手记，也可以在课件阅读器里边看边记，笔记会自动关联到那一页。
        </p>
        <button class="btn primary mobile-create" @click="create">
          <StudyIcon name="edit" :size="16" />
          写第一篇笔记
        </button>
      </div>
    </aside>

    <section class="edit-pane card">
      <NoteEditor
        v-if="editorKey"
        :key="editorKey"
        :note="current"
        :new-id="current ? undefined : newId"
        :initial-course="draftCourse"
        :initial-anchor="draftAnchor"
        :initial-content="draftContent"
        @save="onSave"
        @remove="onRemove"
        @back="router.push('/notes')"
      />
      <div v-else-if="routeId" class="empty">
        <span class="empty-icon"><StudyIcon name="alert" :size="26" /></span>
        <h2>找不到这条笔记</h2>
        <p class="muted">它可能已经被删除，或者链接不完整。</p>
        <RouterLink class="btn" to="/notes">回到笔记列表</RouterLink>
      </div>
      <div v-else class="empty">
        <span class="empty-icon"><StudyIcon name="edit" :size="26" /></span>
        <h2>{{ store.notes.length ? '选一篇笔记，或者新写一篇' : '写下第一篇笔记' }}</h2>
        <p class="muted">支持 Markdown 和待办清单，还能引用课件里的某一页、代码库里的片段。</p>
        <div class="row">
          <button class="btn primary" @click="create">
            <StudyIcon name="plus" :size="15" />
            新建笔记
          </button>
        </div>
        <p class="muted small keys">
          <kbd>Ctrl</kbd>
          +
          <kbd>B</kbd>
          加粗，
          <kbd>Ctrl</kbd>
          +
          <kbd>S</kbd>
          立即保存，在列表行末回车会自动续上项目符号
        </p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.notes-page {
  max-width: 1480px;
  height: calc(100dvh - var(--topbar-h));
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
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
  display: flex;
  gap: 0.35rem;
  padding: 0 1rem 0.6rem;
}
.search {
  position: relative;
  flex: 1;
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
.search-row .btn {
  position: relative;
}
.on {
  color: var(--pine-ink);
  background: var(--pine-soft) !important;
}
.badge-dot {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 99px;
  background: var(--pine);
  color: var(--on-pine);
  font-size: 0.68rem;
  display: grid;
  place-items: center;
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
.filters select:last-child {
  grid-column: 1 / -1;
}
.note-list {
  flex: 1;
  overflow: auto;
  list-style: none;
  margin: 0;
  padding: 0.35rem 0.5rem 0.5rem;
  border-top: 1px solid var(--line);
}
.note-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  overflow-wrap: anywhere;
  gap: 0.2rem;
  padding: 0.7rem 0.65rem;
  border-radius: var(--r-md);
  color: var(--ink);
  text-decoration: none;
}
li + li {
  border-top: 1px solid var(--line);
}
.note-item:hover {
  background: var(--surface-2);
  text-decoration: none;
}
.note-item.active {
  background: linear-gradient(
    90deg,
    var(--tone-soft),
    color-mix(in srgb, var(--tone-soft) 35%, var(--surface))
  );
  box-shadow: inset 3px 0 0 var(--tone);
}
li:has(.active) + li,
li:has(+ li .active) {
  border-color: transparent;
}
.item-top {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}
.item-top b {
  flex: 1;
  font-size: 0.95rem;
}
.item-top time {
  flex-shrink: 0;
  font-size: 0.75rem;
}
.pin {
  color: var(--marker-ink);
  flex-shrink: 0;
  align-self: center;
}
.excerpt {
  color: var(--ink-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.5;
}
.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 0.6rem;
  align-items: center;
  font-size: 0.78rem;
}
.item-meta > span {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}
.course {
  color: var(--ink-2);
  font-weight: 600;
}
.course .dot {
  width: 7px;
  height: 7px;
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
.edit-pane {
  display: flex;
  flex-direction: column;
}
.edit-pane > .empty {
  flex: 1;
  align-content: center;
}
.keys {
  margin-top: 1.25rem;
  max-width: 30rem;
}
.mobile-create {
  display: none;
}

@media (max-width: 899px) {
  .notes-page {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
    min-height: calc(100dvh - var(--topbar-h));
  }
  .notes-page.opened .list-pane,
  .notes-page:not(.opened) .edit-pane {
    display: none;
  }
  .list-pane {
    min-height: 60dvh;
  }
  .mobile-create {
    display: inline-flex;
    margin-top: 0.75rem;
  }
  .note-list {
    overflow: visible;
  }
  .edit-pane {
    height: calc(100dvh - var(--topbar-h) - 2.5rem);
  }
}
@media (max-width: 639px) {
  .notes-page {
    padding: 0.6rem 0.6rem 5.5rem;
  }
  .edit-pane {
    height: calc(100dvh - 52px - 5.5rem - env(safe-area-inset-bottom));
    min-height: 16.5rem;
  }
}
</style>
