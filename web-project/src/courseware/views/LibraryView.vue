<!-- 课件库：拖入或选择 PDF / PPTX 导入，按课程、格式筛选，搜索、排序、分页；卡片显示封面和阅读进度。
     地址 ?import=1 打开导入窗口，?course=id 只看某门课的课件。 -->
<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { queryList } from '../../shell/core/query'
import { useFilesStore, fileExtension } from '../stores/files'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { toast, toastUndo } from '../../shell/services/toast'
import { confirmDialog } from '../../shell/services/confirm'
import { forgetCover } from '../services/covers'
import BaseModal from '../../shell/components/base/BaseModal.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import ListPager from '../../shell/components/base/ListPager.vue'
import FileCover from '../components/FileCover.vue'
import type { StudyFile } from '../../shell/types/models'

const route = useRoute()
const router = useRouter()
const library = useFilesStore()
const schedule = useScheduleStore()
const keyword = ref('')
const kind = ref('')
const course = ref(typeof route.query.course === 'string' ? route.query.course : '')
const sort = ref<'lastOpenedAt' | 'createdAt' | 'name'>('lastOpenedAt')
const page = ref(1)
const rows = computed(() =>
  queryList(
    library.files.filter(
      (f) => !course.value || (course.value === 'none' ? !f.courseId : f.courseId === course.value),
    ),
    {
      keyword: keyword.value,
      fields: ['name'],
      filters: kind.value ? { type: kind.value } : {},
      sortBy: sort.value,
      order: sort.value === 'name' ? 'asc' : 'desc',
      page: page.value,
      pageSize: 12,
    },
  ),
)
watch([keyword, kind, course, sort], () => (page.value = 1))

// ---------- 导入 ----------
const importing = ref(false)
const pending = ref<File[]>([])
const importCourse = ref('')
const busy = ref(false)
const done = ref(0)
const errors = ref<string[]>([])
const dragging = ref(false)
const picker = ref<HTMLInputElement>()
let dragDepth = 0

function openImport() {
  pending.value = []
  errors.value = []
  importCourse.value = course.value && course.value !== 'none' ? course.value : ''
  importing.value = true
}
function addFiles(list: FileList | File[] | null | undefined) {
  const incoming = Array.from(list ?? [])
  const bad = incoming.filter((f) => !['pdf', 'pptx'].includes(fileExtension(f.name)))
  pending.value.push(...incoming.filter((f) => !bad.includes(f)))
  errors.value = bad.map((f) =>
    fileExtension(f.name) === 'ppt'
      ? '「' + f.name + '」是旧版 .ppt，请先在 PowerPoint / WPS 中另存为 .pptx 或 PDF'
      : '「' + f.name + '」不是 PDF 或 PPTX，已跳过',
  )
}
function choose(event: Event) {
  addFiles((event.target as HTMLInputElement).files)
  ;(event.target as HTMLInputElement).value = ''
}
async function upload() {
  if (!pending.value.length) return
  busy.value = true
  done.value = 0
  const failed: string[] = []
  let lastId = ''
  for (const file of [...pending.value]) {
    try {
      lastId = await library.add(file, file.name, importCourse.value || undefined)
    } catch (e) {
      failed.push(e instanceof Error ? e.message : '「' + file.name + '」导入失败')
    }
    done.value++
  }
  busy.value = false
  const ok = pending.value.length - failed.length
  errors.value = failed
  if (!failed.length) {
    importing.value = false
    pending.value = []
  } else pending.value = []
  if (ok)
    toast('已导入 ' + ok + ' 份课件', {
      tone: 'success',
      action:
        ok === 1 && lastId
          ? { label: '打开', run: () => void router.push('/reader/' + lastId) }
          : undefined,
    })
}
// 整页拖放：把文件拖到页面任意位置即可导入
function dragEnter(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  dragDepth++
  dragging.value = true
}
function dragLeave() {
  dragDepth = Math.max(0, dragDepth - 1)
  if (!dragDepth) dragging.value = false
}
function drop(event: DragEvent) {
  dragDepth = 0
  dragging.value = false
  if (!event.dataTransfer?.files.length) return
  if (!importing.value) openImport()
  addFiles(event.dataTransfer.files)
}

// ---------- 编辑与删除 ----------
const editing = ref<StudyFile>()
const editName = ref('')
const editCourse = ref('')
function edit(file: StudyFile) {
  editing.value = file
  editName.value = file.name
  editCourse.value = file.courseId ?? ''
}
function saveEdit() {
  if (!editing.value || !editName.value.trim()) return
  library.rename(editing.value.id, editName.value)
  library.setCourse(editing.value.id, editCourse.value || undefined)
  editing.value = undefined
  toast('已保存', { tone: 'success' })
}
async function remove(file: StudyFile) {
  const ok = await confirmDialog({
    title: '删除「' + file.name + '」？',
    message: '课件文件会从这台电脑上删除。钉在这份课件上的笔记会保留，并显示「课件已删除」。',
    confirmText: '删除课件',
    danger: true,
  })
  if (!ok) return
  editing.value = undefined
  try {
    const removed = await library.remove(file.id)
    forgetCover(file.id)
    if (removed)
      toastUndo(
        '已删除「' + file.name + '」',
        () => void library.restore(removed.file, removed.blob, removed.index),
      )
  } catch {
    toast('删除失败，请重试', { tone: 'error' })
  }
}
function courseOf(id?: string) {
  return schedule.courses.find((c) => c.id === id)
}
function size(bytes: number) {
  return bytes < 1048576
    ? Math.max(1, Math.round(bytes / 1024)) + ' KB'
    : (bytes / 1048576).toFixed(1) + ' MB'
}
function applyQuery() {
  if (route.query.import) {
    openImport()
    void router.replace({ path: '/library', query: course.value ? { course: course.value } : {} })
  }
}
watch(() => route.query.import, applyQuery)
onMounted(() => {
  applyQuery()
  window.addEventListener('dragenter', dragEnter)
  window.addEventListener('dragleave', dragLeave)
  window.addEventListener('dragover', prevent)
  window.addEventListener('drop', onWindowDrop)
})
function prevent(event: DragEvent) {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
}
function onWindowDrop(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  drop(event)
}
onBeforeUnmount(() => {
  window.removeEventListener('dragenter', dragEnter)
  window.removeEventListener('dragleave', dragLeave)
  window.removeEventListener('dragover', prevent)
  window.removeEventListener('drop', onWindowDrop)
})
</script>
<template>
  <main class="page library">
    <header class="page-head">
      <div>
        <h1>课件库</h1>
        <p class="sub">
          {{
            library.files.length
              ? '共 ' + library.files.length + ' 份课件'
              : '把老师发的 PDF 或 PPTX 课件放进来'
          }}，也可以直接拖进这个页面
        </p>
      </div>
      <button class="btn primary" @click="openImport">
        <StudyIcon name="upload" :size="16" />
        导入课件
      </button>
    </header>

    <template v-if="library.files.length">
      <div class="filters">
        <label class="field search">
          <span class="sr-only">搜索课件</span>
          <input v-model="keyword" type="search" placeholder="搜索文件名" />
        </label>
        <div class="seg" role="group" aria-label="格式">
          <button :aria-pressed="kind === ''" @click="kind = ''">全部</button>
          <button :aria-pressed="kind === 'pdf'" @click="kind = 'pdf'">PDF</button>
          <button :aria-pressed="kind === 'pptx'" @click="kind = 'pptx'">PPTX</button>
        </div>
        <label class="field sort">
          <span class="sr-only">排序</span>
          <select v-model="sort">
            <option value="lastOpenedAt">最近阅读</option>
            <option value="createdAt">最近导入</option>
            <option value="name">文件名</option>
          </select>
        </label>
      </div>
      <div v-if="schedule.courses.length" class="course-chips">
        <button class="chip" :aria-pressed="course === ''" @click="course = ''">全部课程</button>
        <button
          v-for="c in schedule.courses"
          :key="c.id"
          class="chip"
          :aria-pressed="course === c.id"
          @click="course = c.id"
        >
          <span class="dot" :style="{ background: c.color }" />
          {{ c.name }}
        </button>
        <button class="chip" :aria-pressed="course === 'none'" @click="course = 'none'">
          未关联课程
        </button>
      </div>

      <div v-if="rows.total" class="cards">
        <article v-for="f in rows.list" :key="f.id" class="file">
          <RouterLink
            :to="'/reader/' + f.id + '?page=' + f.lastPage"
            class="open"
            :aria-label="'阅读 ' + f.name"
          >
            <FileCover :file="f" />
          </RouterLink>
          <div class="info">
            <RouterLink :to="'/reader/' + f.id + '?page=' + f.lastPage" class="name">
              {{ f.name }}
            </RouterLink>
            <span class="meta">
              <template v-if="courseOf(f.courseId)">
                <span class="dot" :style="{ background: courseOf(f.courseId)?.color }" />
                {{ courseOf(f.courseId)?.name }}
              </template>
              <template v-else>未关联课程</template>
              <span class="muted">{{ size(f.size) }}</span>
            </span>
            <span class="read">
              <span class="progress">
                <i
                  :style="{
                    width:
                      f.lastOpenedAt && f.pageCount ? (f.lastPage / f.pageCount) * 100 + '%' : '0',
                  }"
                />
              </span>
              <span class="num small">
                {{ f.lastOpenedAt ? f.lastPage + ' / ' + (f.pageCount || '?') : '未读' }}
              </span>
            </span>
          </div>
          <button class="btn ghost icon sm more" :aria-label="'编辑 ' + f.name" @click="edit(f)">
            <StudyIcon name="more" :size="18" :stroke="2.6" />
          </button>
        </article>
      </div>
      <div v-else class="empty">
        <h3>没有符合条件的课件</h3>
        <div class="toolbar">
          <button class="btn" @click="((keyword = ''), (kind = ''), (course = ''))">
            清除筛选
          </button>
        </div>
      </div>
      <ListPager
        :page="rows.page"
        :page-count="rows.pageCount"
        :total="rows.total"
        unit="份"
        @change="page = $event"
      />
    </template>

    <div v-else class="empty big-drop" :class="{ over: dragging }">
      <span class="empty-icon"><StudyIcon name="library" :size="26" /></span>
      <h2>课件库还是空的</h2>
      <p>把 PDF 或 PPTX 拖到这里，或者点下面的按钮。课件只保存在这台电脑上。</p>
      <div class="toolbar">
        <button class="btn primary" @click="openImport">
          <StudyIcon name="upload" :size="16" />
          选择课件
        </button>
      </div>
      <ul class="after-import" aria-label="导入以后可以">
        <li data-tone="notes">
          <StudyIcon name="pin" :size="16" />
          <span>
            <b>页旁记笔记</b>
            笔记钉在这一页，点一下就回来
          </span>
        </li>
        <li data-tone="library">
          <StudyIcon name="ai" :size="16" />
          <span>
            <b>AI 讲这一页</b>
            解释、出题、整理成笔记
          </span>
        </li>
        <li data-tone="schedule">
          <StudyIcon name="history" :size="16" />
          <span>
            <b>接着上次读</b>
            记住每份课件读到第几页
          </span>
        </li>
      </ul>
    </div>

    <div v-if="dragging" class="drop-overlay" aria-hidden="true">
      <div>
        <StudyIcon name="upload" :size="32" />
        <b>松开即可导入课件</b>
        <span>支持 PDF 和 PPTX</span>
      </div>
    </div>

    <BaseModal
      v-if="importing"
      title="导入课件"
      description="支持 PDF 和 PPTX。旧版 .ppt 请先另存为 .pptx 或 PDF。"
      @close="!busy && (importing = false)"
    >
      <div class="stack">
        <button class="drop" type="button" :disabled="busy" @click="picker?.click()">
          <StudyIcon name="upload" :size="24" />
          <b>点击选择文件</b>
          <span>或把文件拖到这里，可以一次选多个</span>
        </button>
        <input
          ref="picker"
          type="file"
          accept=".pdf,.pptx"
          multiple
          class="sr-only"
          @change="choose"
        />
        <ul v-if="pending.length" class="pending">
          <li v-for="(f, i) in pending" :key="f.name + i">
            <span class="badge">{{ fileExtension(f.name).toUpperCase() }}</span>
            <span class="ellipsis">{{ f.name }}</span>
            <span class="muted small">{{ size(f.size) }}</span>
            <button
              class="btn ghost icon sm"
              :disabled="busy"
              :aria-label="'移除 ' + f.name"
              @click="pending.splice(i, 1)"
            >
              <StudyIcon name="close" :size="14" />
            </button>
          </li>
        </ul>
        <label v-if="schedule.courses.length" class="field">
          <span>关联到课程</span>
          <select v-model="importCourse" :disabled="busy">
            <option value="">不关联</option>
            <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
        <div v-if="busy && pending.length" class="progress">
          <i :style="{ width: (done / pending.length) * 100 + '%' }" />
        </div>
        <p v-for="e in errors" :key="e" role="alert">{{ e }}</p>
      </div>
      <template #footer>
        <button class="btn" :disabled="busy" @click="importing = false">取消</button>
        <button class="btn primary" :disabled="busy || !pending.length" @click="upload">
          {{
            busy
              ? '正在导入 ' + done + ' / ' + pending.length
              : pending.length
                ? '导入 ' + pending.length + ' 份课件'
                : '导入'
          }}
        </button>
      </template>
    </BaseModal>

    <BaseModal v-if="editing" title="课件信息" size="sm" @close="editing = undefined">
      <form class="stack" @submit.prevent="saveEdit">
        <label class="field">
          <span>名称</span>
          <input v-model="editName" maxlength="120" />
        </label>
        <label class="field">
          <span>关联课程</span>
          <select v-model="editCourse">
            <option value="">不关联</option>
            <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
        <div class="toolbar">
          <button class="btn primary" :disabled="!editName.trim()">保存</button>
          <button type="button" class="btn ghost danger" @click="remove(editing)">
            <StudyIcon name="trash" :size="15" />
            删除课件
          </button>
        </div>
      </form>
    </BaseModal>
  </main>
</template>
<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin-bottom: 0.65rem;
}
.filters .search {
  flex: 1 1 14rem;
  max-width: 26rem;
}
.filters .sort select {
  width: auto;
}
.course-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 1rem;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 13.5rem), 1fr));
  gap: 1rem;
}
/* 课件卡片：一叠讲义，悬停时最上面一张微微抬起 */
.file {
  position: relative;
  display: grid;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--surface);
  overflow: hidden;
  box-shadow:
    var(--sheet-edge),
    var(--shadow-sheet),
    5px 5px 0 -1px var(--surface-2),
    5px 5px 0 0 var(--line);
  transition:
    border-color 0.25s,
    box-shadow 0.35s var(--ease),
    transform 0.35s var(--ease);
}
.file:hover {
  border-color: color-mix(in srgb, var(--pine) 30%, var(--line));
  box-shadow:
    var(--sheet-edge),
    var(--shadow-lift),
    8px 8px 0 -1px var(--surface-2),
    8px 8px 0 0 var(--line);
  transform: translate(-2px, -4px);
}
.file :deep(.cover img) {
  transition: transform 0.5s var(--ease);
}
.file:hover :deep(.cover img) {
  transform: scale(1.025);
}
.open {
  display: block;
}
.info {
  display: grid;
  gap: 0.35rem;
  padding: 0.75rem 0.85rem 0.85rem;
  min-width: 0;
}
.name {
  font-weight: 650;
  color: var(--ink);
  line-height: 1.4;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.meta {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: var(--ink-2);
  flex-wrap: wrap;
}
.meta .muted {
  margin-left: auto;
}
.read {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.read .progress {
  flex: 1;
}
.read .num {
  color: var(--muted);
}
.more {
  position: absolute;
  top: 0.45rem;
  right: 0.45rem;
  background: var(--surface) !important;
  box-shadow: var(--shadow-1);
  opacity: 0.85;
}
.file:hover .more,
.more:focus-visible {
  opacity: 1;
}
.after-import {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 13rem));
  gap: 0.75rem;
  margin: 1.1rem 0 0;
  padding: 0;
  list-style: none;
  text-align: left;
}
.after-import li {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  padding: 0.75rem 0.8rem;
  border: 1px solid color-mix(in srgb, var(--tone) 22%, var(--line));
  border-radius: var(--r-md);
  background: linear-gradient(160deg, var(--surface), var(--tone-soft));
  box-shadow: var(--sheet-edge);
  color: var(--tone);
}
.after-import li:nth-child(1) {
  transform: rotate(-1.2deg);
}
.after-import li:nth-child(3) {
  transform: rotate(1deg);
}
.after-import span {
  display: grid;
  gap: 0.15rem;
  font-size: 0.78rem;
  color: var(--muted);
}
.after-import b {
  font-size: 0.86rem;
  color: var(--ink);
}
@media (max-width: 639px) {
  .after-import {
    grid-template-columns: 1fr;
    width: min(100%, 18rem);
  }
}
.big-drop.over,
.drop:hover {
  border-color: var(--pine);
  background: var(--pine-soft);
}
.drop-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--pine) 22%, transparent);
  backdrop-filter: blur(2px);
  pointer-events: none;
}
.drop-overlay div {
  display: grid;
  justify-items: center;
  gap: 0.35rem;
  padding: 2rem 3rem;
  border: 2px dashed var(--pine);
  border-radius: var(--r-xl);
  background: var(--surface);
  color: var(--pine-ink);
}
.drop-overlay span {
  color: var(--muted);
  font-size: 0.88rem;
}
.drop {
  display: grid;
  justify-items: center;
  gap: 0.3rem;
  padding: 1.6rem 1rem;
  border: 1.5px dashed var(--line-strong);
  border-radius: var(--r-lg);
  background: var(--surface-2);
  color: var(--ink-2);
}
.drop svg {
  color: var(--pine);
}
.drop span {
  font-size: 0.84rem;
  color: var(--muted);
}
.pending {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.3rem;
}
.pending li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.35rem 0.5rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
  min-width: 0;
}
.pending .ellipsis {
  flex: 1;
}
</style>
