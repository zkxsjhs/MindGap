<!-- 课件库：按课程、格式筛选与搜索课件；导入弹窗、整页拖放导入和课件信息编辑。 -->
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
import LibraryFilterBar from '../components/LibraryFilterBar.vue'
import FileGrid from '../components/FileGrid.vue'
import ImportFileDialog from '../components/ImportFileDialog.vue'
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
      <LibraryFilterBar
        v-model:keyword="keyword"
        v-model:kind="kind"
        v-model:course="course"
        v-model:sort="sort"
        :courses="schedule.courses"
      />

      <FileGrid v-if="rows.total" :files="rows.list" :courses="schedule.courses" @edit="edit" />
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

    <ImportFileDialog
      v-if="importing"
      v-model:import-course="importCourse"
      :pending="pending"
      :busy="busy"
      :done="done"
      :errors="errors"
      :courses="schedule.courses"
      @choose="choose"
      @remove-pending="pending.splice($event, 1)"
      @upload="upload"
      @close="importing = false"
    />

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
/* 空库时整个页面都是拖放目标 */
.big-drop.over {
  border-color: var(--pine);
  background: var(--pine-soft);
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
</style>
