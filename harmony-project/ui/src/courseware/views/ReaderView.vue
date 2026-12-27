<!-- 课件阅读：编排工具栏、搜索条、阅读画布与页旁笔记。
     地址始终带 ?page=，笔记与阅读进度使用同一页码。 -->
<script setup lang="ts">
import { ref, shallowRef, computed, watch, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EngineViewer from '../components/EngineViewer.vue'
import ReaderToolbar from '../components/ReaderToolbar.vue'
import ReaderSearchBar from '../components/ReaderSearchBar.vue'
import PageNotesSidebar from '../components/PageNotesSidebar.vue'
import PageNoteDialog from '../components/PageNoteDialog.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import { useFilesStore } from '../stores/files'
import { useTimerStore } from '../../timeline/stores/timer'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { readFile } from '../services/fileStore'
import { toast } from '../../shell/services/toast'
import { useTimerView } from '../../timeline/composables/useTimerView'
import { useReaderSearch } from '../composables/useReaderSearch'
import { usePageNotes } from '../composables/usePageNotes'
import { formatUnsupported } from '../core/pptxSupport'
import type { Note } from '../../shell/types/models'
import type { UnsupportedStat } from '../core/pptxSupport'

const route = useRoute()
const router = useRouter()
const files = useFilesStore()
const timer = useTimerStore()
const schedule = useScheduleStore()
const timerView = useTimerView(1000)

const file = computed(() => files.files.find((f) => f.id === route.params.fileId))
const page = computed(() =>
  Math.max(1, Math.trunc(Number(route.query.page) || file.value?.lastPage || 1)),
)
const course = computed(() => schedule.courses.find((c) => c.id === file.value?.courseId))
const source = shallowRef<Blob>()
const viewer = ref<InstanceType<typeof EngineViewer>>()
const count = ref(0)
const pageText = ref('')
const renderedPage = ref(0)
const error = ref('')
const scale = ref(1)
const rail = ref(window.innerWidth >= 1100)
const side = ref<'notes' | ''>(window.innerWidth >= 900 ? 'notes' : '')
// 用完整编辑器写或改的那条笔记；{} 表示新建
const noteDialog = ref<{ note?: Note } | null>(null)
// 当前页无法完整显示的元素统计（来自 PPTX 内核），空数组表示全部支持
const unsupported = ref<UnsupportedStat[]>([])
const fullscreen = ref(false)
let loadId = 0

const { searchOpen, keyword, hits, searched, searching, progress, find, cancel, jumpHit } =
  useReaderSearch({
    viewer: () => viewer.value,
    page: () => page.value,
    count: () => count.value,
    go,
  })
const { draft, pageNotes, fileNotes, saveNote, removeNote } = usePageNotes({
  file: () => file.value,
  page: () => page.value,
})

async function open() {
  const id = ++loadId
  // 切换课件时自动取消进行中的搜索
  cancel()
  keyword.value = ''
  hits.value = []
  searched.value = false
  searchOpen.value = false
  unsupported.value = []
  source.value = undefined
  count.value = 0
  error.value = ''
  pageText.value = ''
  renderedPage.value = 0
  if (!file.value) return
  try {
    const blob = await readFile(file.value.id)
    if (id === loadId) source.value = blob
  } catch (e) {
    if (id === loadId) error.value = e instanceof Error ? e.message : '读取失败，请重试。'
  }
}
watch(() => route.params.fileId, open, { immediate: true })
function go(p: number) {
  const target = Math.min(Math.max(1, Math.trunc(p) || 1), count.value || 1)
  if (target !== page.value) void router.replace({ path: route.path, query: { page: target } })
}
function moved(p: number) {
  if (!file.value) return
  renderedPage.value = p
  files.mark(file.value.id, p, count.value)
  if (String(route.query.page) !== String(p))
    void router.replace({ path: route.path, query: { page: p } })
}
// 在应用窗口内展开，保留可用的系统手势和输入法，不依赖浏览器全屏权限。
function toggleFullscreen() {
  fullscreen.value = !fullscreen.value
}
function exitFullscreen(event: KeyboardEvent) {
  if (event.key === 'Escape' && !noteDialog.value && !event.defaultPrevented)
    fullscreen.value = false
}
function focus() {
  if (!file.value) return
  if (timer.timerState.phase !== 'idle') {
    void router.push('/focus')
    return
  }
  void timer.dispatch({
    type: 'start',
    title: '阅读：' + file.value.name.replace(/\.\w+$/, ''),
    courseId: file.value.courseId,
    fileId: file.value.id,
  })
  toast('开始专注阅读，' + timer.settings.focusMinutes + ' 分钟后提醒你休息', { tone: 'success' })
}
// 打开完整编辑器：输入框里已经写了字，就先存成笔记再接着编辑
function openEditor(note?: Note) {
  if (note) noteDialog.value = { note }
  else if (draft.value.trim()) {
    const saved = saveNote()
    if (saved) noteDialog.value = { note: saved }
  } else noteDialog.value = {}
}
onMounted(() => document.addEventListener('keydown', exitFullscreen))
onBeforeUnmount(() => {
  loadId++
  document.removeEventListener('keydown', exitFullscreen)
})
</script>
<template>
  <main class="reader" :class="{ fullscreen }">
    <ReaderToolbar
      v-model:scale="scale"
      v-model:rail="rail"
      v-model:search-open="searchOpen"
      v-model:side="side"
      :file="file"
      :course="course"
      :page="page"
      :count="count"
      :fullscreen="fullscreen"
      :timer-active="timerView.active.value"
      :timer-clock="timerView.clock.value"
      :page-note-count="pageNotes.length"
      @go="go"
      @toggle-fullscreen="toggleFullscreen"
      @focus="focus"
    />
    <ReaderSearchBar
      v-if="searchOpen && count"
      v-model:keyword="keyword"
      :hits="hits"
      :searched="searched"
      :searching="searching"
      :progress="progress"
      :page="page"
      @find="find"
      @cancel="cancel"
      @go="go"
      @jump="jumpHit"
      @close="searchOpen = false"
    />

    <div v-if="!file" class="state">
      <div class="empty">
        <span class="empty-icon"><StudyIcon name="library" :size="24" /></span>
        <h2>这份课件已经删除</h2>
        <p>钉在它上面的笔记仍然保存在笔记区。</p>
        <div class="toolbar">
          <RouterLink class="btn primary" to="/library">返回课件库</RouterLink>
        </div>
      </div>
    </div>
    <div v-else-if="error" class="state">
      <div class="empty">
        <h2>课件打不开</h2>
        <p>{{ error }}</p>
        <div class="toolbar"><button class="btn" @click="open">重试</button></div>
      </div>
    </div>
    <div v-else class="body" :class="{ 'with-side': side }">
      <EngineViewer
        v-if="source"
        ref="viewer"
        :source="source"
        :type="file.type === 'pdf' ? 'pdf' : 'pptx'"
        :page="page"
        :scale="scale"
        :rail="rail"
        @ready="(n) => (count = n)"
        @page-change="moved"
        @page-text="pageText = $event"
        @error="pageText = ''"
        @unsupported="unsupported = $event"
      />
      <div v-else class="state"><div class="skeleton loading-sheet" /></div>

      <PageNotesSidebar
        v-if="side === 'notes'"
        v-model:draft="draft"
        :page="page"
        :file-notes="fileNotes"
        :notes="pageNotes"
        :page-text="renderedPage === page ? pageText : ''"
        @close="side = ''"
        @save="saveNote"
        @remove="removeNote"
        @edit="openEditor"
        @expand="openEditor()"
      />
    </div>
    <div v-if="file && !error && unsupported.length" class="unsupported-strip" role="status">
      本页的 {{ formatUnsupported(unsupported) }}无法完整显示，可改用 PDF 版本
    </div>
    <div
      v-if="count"
      class="progress read-progress"
      :aria-label="'阅读进度 ' + page + ' / ' + count"
    >
      <i :style="{ width: (page / count) * 100 + '%' }" />
    </div>
    <PageNoteDialog
      v-if="noteDialog && file"
      :note="noteDialog.note"
      :anchor="{ fileId: file.id, page }"
      :course-id="file.courseId"
      @close="noteDialog = null"
    />
  </main>
</template>
<style scoped>
.reader {
  /* 工具栏、搜索条（可选）、正文、进度条依次排列，正文占满剩余高度 */
  display: flex;
  flex-direction: column;
  height: calc(100dvh - var(--topbar-h));
  min-height: 420px;
  /* 讲义摊在台灯下的方格桌面上 */
  background:
    radial-gradient(70% 60% at 50% 0%, var(--lamp-soft), transparent 70%),
    linear-gradient(var(--grid-line) 1px, transparent 1px) 0 0 / 100% 24px,
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px) 0 0 / 24px 100%,
    var(--surface-3);
}
.reader.fullscreen {
  position: fixed;
  inset: 0;
  z-index: 40;
  height: 100dvh;
  min-height: 0;
  overflow: auto;
}
.body {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
}
.body.with-side {
  grid-template-columns: minmax(0, 1fr) 320px;
}
.state {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 1.5rem;
}
.loading-sheet {
  width: min(52rem, 90%);
  aspect-ratio: 16 / 9;
}
.unsupported-strip {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 0.4rem;
  padding: 0.4rem 0.75rem;
  border-bottom: 1px solid color-mix(in srgb, var(--warning) 30%, transparent);
  background: var(--warning-soft);
  color: var(--ink-2);
  font-size: 0.84rem;
}
.read-progress {
  flex-shrink: 0;
  height: 3px;
  border-radius: 0;
}
.read-progress i {
  background: var(--marker);
  transition: width 0.2s;
}
@media (max-width: 899px) {
  .reader {
    min-height: 0;
  }
  .body.with-side {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) min(56%, 24rem);
  }
}
@media (max-width: 639px) {
  .reader {
    height: calc(100dvh - 52px - 70px - max(10px, env(safe-area-inset-bottom)));
  }
}
@media (max-height: 540px) and (max-width: 899px) {
  .body.with-side {
    grid-template-rows: 0 minmax(0, 1fr);
  }
  .body.with-side :deep(.viewer) {
    visibility: hidden;
  }
}
</style>
