<!-- 课件阅读：工具栏（翻页、缩放、缩略图、搜索、全屏、专注、AI）+ 课件画布 + 页旁笔记。
     地址始终带 ?page=，笔记、专注和 AI 都从同一个阅读位置取上下文。 -->
<script setup lang="ts">
import { ref, shallowRef, computed, watch, onBeforeUnmount, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EngineViewer from '../components/EngineViewer.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import { useFilesStore } from '../stores/files'
import { useNotesStore } from '../../notes-code-ai/stores/notes'
import { useTimerStore } from '../../timeline/stores/timer'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { readFile } from '../services/fileStore'
import { toast, toastUndo } from '../../shell/services/toast'
import { openAi } from '../../notes-code-ai/services/aiBus'
import { useTimerView } from '../../timeline/composables/useTimerView'
import type { Task } from '../../notes-code-ai/ai/prompts'
import PopMenu from '../../shell/components/base/PopMenu.vue'
import PageNoteDialog from '../components/PageNoteDialog.vue'
import type { Note } from '../../shell/types/models'

const route = useRoute()
const router = useRouter()
const files = useFilesStore()
const notes = useNotesStore()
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
const error = ref('')
const pageReady = ref(false)
const preparing = ref(false)
const scale = ref(1)
const rail = ref(window.innerWidth >= 1100)
const side = ref<'notes' | ''>(window.innerWidth >= 900 ? 'notes' : '')
const searchOpen = ref(false)
const keyword = ref('')
const hits = ref<number[]>([])
const searched = ref(false)
const pageInput = ref(page.value)
const draft = ref('')
// 用完整编辑器写或改的那条笔记；{} 表示新建
const noteDialog = ref<{ note?: Note } | null>(null)
const root = ref<HTMLElement>()
const fullscreen = ref(false)
const aiItems: { task: Task; name: string; desc: string; icon: string; auto: boolean }[] = [
  {
    task: 'explainSlide',
    name: '讲解这一页',
    desc: '用简单的话讲清这一页的内容',
    icon: 'wand',
    auto: true,
  },
  {
    task: 'slideToNote',
    name: '生成本页笔记',
    desc: '整理成笔记草稿，确认后保存',
    icon: 'notes',
    auto: true,
  },
  {
    task: 'askDeck',
    name: '就课件提问',
    desc: '围绕这份课件问任何问题',
    icon: 'send',
    auto: false,
  },
  {
    task: 'summarizeDeck',
    name: '总结整份课件',
    desc: '分段阅读全部页面，生成复习提纲',
    icon: 'list',
    auto: true,
  },
]
const zooms = [0.5, 0.75, 1, 1.25, 1.5, 2]

const pageNotes = computed(() =>
  notes.notes.filter((n) => n.anchor?.fileId === file.value?.id && n.anchor?.page === page.value),
)
const fileNotes = computed(
  () => notes.notes.filter((n) => n.anchor?.fileId === file.value?.id).length,
)
let loadId = 0,
  actionId = 0

async function open() {
  const id = ++loadId
  source.value = undefined
  count.value = 0
  error.value = ''
  pageText.value = ''
  pageReady.value = false
  if (!file.value) return
  try {
    const blob = await readFile(file.value.id)
    if (id === loadId) source.value = blob
  } catch (e) {
    if (id === loadId) error.value = e instanceof Error ? e.message : '读取失败，请重试。'
  }
}
watch(() => route.params.fileId, open, { immediate: true })
watch(page, (p) => {
  pageInput.value = p
  actionId++
  preparing.value = false
})
function go(p: number) {
  const target = Math.min(Math.max(1, Math.trunc(p) || 1), count.value || 1)
  if (target !== page.value) void router.replace({ path: route.path, query: { page: target } })
  else pageInput.value = target
}
function moved(p: number) {
  if (!file.value) return
  files.mark(file.value.id, p, count.value)
  if (String(route.query.page) !== String(p))
    void router.replace({ path: route.path, query: { page: p } })
}
function zoom(step: number) {
  const index = zooms.indexOf(scale.value)
  scale.value = zooms[Math.min(zooms.length - 1, Math.max(0, (index < 0 ? 2 : index) + step))]
}
async function find() {
  const q = keyword.value.trim()
  if (!q || !viewer.value) return
  hits.value = await viewer.value.search(q)
  searched.value = true
  const next = hits.value.find((n) => n > page.value) ?? hits.value[0]
  if (next) go(next)
}
function jumpHit(step: number) {
  if (!hits.value.length) return
  const index = hits.value.indexOf(page.value)
  const next = hits.value[(index + step + hits.value.length) % hits.value.length] ?? hits.value[0]
  go(next)
}
watch(keyword, () => {
  hits.value = []
  searched.value = false
})
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await root.value?.requestFullscreen()
  } catch {
    toast('浏览器不允许全屏')
  }
}
function onFullscreen() {
  fullscreen.value = !!document.fullscreenElement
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
function saveNote(): Note | undefined {
  const text = draft.value.trim()
  if (!text || !file.value) return
  // 多行时第一行作标题、其余作正文；只有一行时整行既是标题也是正文
  const [head, ...rest] = text.split('\n')
  const first = head.replace(/^#+\s*/, '').trim()
  const body = rest.join('\n').trim()
  const now = Date.now()
  const note: Note = {
    id: crypto.randomUUID(),
    title: (first.length > 40 ? first.slice(0, 40) + '…' : first) || '第 ' + page.value + ' 页笔记',
    content: body || text,
    courseId: file.value.courseId,
    tags: [],
    anchor: { fileId: file.value.id, page: page.value },
    createdAt: now,
    updatedAt: now,
  }
  notes.saveNote(note)
  draft.value = ''
  toast('笔记已钉在第 ' + page.value + ' 页', { tone: 'success' })
  return note
}
// 打开完整编辑器：输入框里已经写了字，就先存成笔记再接着编辑
function openEditor(note?: Note) {
  if (note) noteDialog.value = { note }
  else if (draft.value.trim()) {
    const saved = saveNote()
    if (saved) noteDialog.value = { note: saved }
  } else noteDialog.value = {}
}
function removeNote(id: string) {
  const removed = notes.removeNote(id)
  if (removed) toastUndo('已删除笔记', () => notes.saveNote(removed))
}
function noteKey(event: KeyboardEvent) {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    saveNote()
  }
}
async function ai(task: Task, autoSend = true) {
  if (!viewer.value || !file.value) return
  const id = ++actionId,
    engine = viewer.value,
    p = page.value,
    f = file.value,
    total = count.value
  preparing.value = true
  try {
    const neighbors: string[] = []
    for (const n of [p - 2, p - 1, p + 1, p + 2])
      if (n >= 1 && n <= total) {
        const text = await engine.getPageText(n)
        neighbors.push('第 ' + n + ' 页 · ' + text.trim().split('\n')[0].slice(0, 100))
      }
    if (id !== actionId) return
    async function* readPages(signal: AbortSignal) {
      for (let n = 1; n <= total; n++) {
        signal.throwIfAborted()
        yield '第 ' + n + ' 页\n' + (await engine.getPageText(n))
      }
    }
    openAi(
      task,
      'slide',
      {
        title: f.name,
        courseId: f.courseId,
        fileId: f.id,
        page: p,
        text: pageText.value,
        neighbors,
        readPages,
      },
      autoSend && task !== 'askDeck',
    )
  } catch {
    toast('读取页面文字失败，请重新打开课件后重试。', { tone: 'error' })
  } finally {
    if (id === actionId) preparing.value = false
  }
}
function onKey(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && count.value) {
    event.preventDefault()
    searchOpen.value = true
    void nextTick(() => document.getElementById('reader-search')?.focus())
  }
}
onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreen)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  loadId++
  actionId++
  document.removeEventListener('fullscreenchange', onFullscreen)
  window.removeEventListener('keydown', onKey)
})
</script>
<template>
  <main ref="root" class="reader" :class="{ fullscreen }">
    <header class="bar">
      <div class="left">
        <RouterLink class="btn ghost icon" to="/library" aria-label="返回课件库" title="返回课件库">
          <StudyIcon name="back" :size="18" />
        </RouterLink>
        <div class="title">
          <h1 class="ellipsis">{{ file?.name || '课件不存在' }}</h1>
          <span v-if="course" class="course">
            <span class="dot" :style="{ background: course.color }" />
            {{ course.name }}
          </span>
        </div>
      </div>
      <div v-if="file && count" class="pager">
        <button
          class="btn ghost icon sm"
          :disabled="page <= 1"
          aria-label="上一页"
          @click="go(page - 1)"
        >
          <StudyIcon name="chevron-left" :size="18" />
        </button>
        <label class="page-box">
          <span class="sr-only">页码</span>
          <input
            v-model.number="pageInput"
            type="number"
            min="1"
            :max="count"
            class="num"
            @change="go(pageInput)"
            @keydown.enter="go(pageInput)"
          />
          <span class="num">/ {{ count }}</span>
        </label>
        <button
          class="btn ghost icon sm"
          :disabled="page >= count"
          aria-label="下一页"
          @click="go(page + 1)"
        >
          <StudyIcon name="chevron-right" :size="18" />
        </button>
      </div>
      <div v-if="file" class="right">
        <div class="zoom">
          <button
            class="btn ghost icon sm"
            :disabled="scale <= zooms[0]"
            aria-label="缩小"
            @click="zoom(-1)"
          >
            <StudyIcon name="zoom-out" :size="17" />
          </button>
          <label>
            <span class="sr-only">缩放</span>
            <select v-model.number="scale" class="num">
              <option v-for="z in zooms" :key="z" :value="z">
                {{ z === 1 ? '适应宽度' : Math.round(z * 100) + '%' }}
              </option>
            </select>
          </label>
          <button
            class="btn ghost icon sm"
            :disabled="scale >= zooms[zooms.length - 1]"
            aria-label="放大"
            @click="zoom(1)"
          >
            <StudyIcon name="zoom-in" :size="17" />
          </button>
        </div>
        <button
          class="btn ghost icon sm wide-only"
          :class="{ on: rail }"
          :aria-pressed="rail"
          title="缩略图"
          aria-label="缩略图"
          @click="rail = !rail"
        >
          <StudyIcon name="panel" :size="17" />
        </button>
        <button
          class="btn ghost icon sm"
          :class="{ on: searchOpen }"
          :aria-pressed="searchOpen"
          title="在课件中搜索（Ctrl + F）"
          aria-label="搜索课件"
          @click="searchOpen = !searchOpen"
        >
          <StudyIcon name="search" :size="17" />
        </button>
        <button
          class="btn ghost icon sm wide-only"
          :title="fullscreen ? '退出全屏' : '全屏阅读'"
          :aria-label="fullscreen ? '退出全屏' : '全屏阅读'"
          @click="toggleFullscreen"
        >
          <StudyIcon :name="fullscreen ? 'shrink' : 'expand'" :size="17" />
        </button>
        <button v-if="timerView.active.value" class="btn sm timer" @click="router.push('/focus')">
          <span class="num">{{ timerView.clock.value }}</span>
        </button>
        <button v-else class="btn sm" @click="focus">
          <StudyIcon name="focus" :size="16" />
          <span class="wide-only">专注阅读</span>
        </button>
        <button
          class="btn sm"
          :class="{ on: side === 'notes' }"
          :aria-pressed="side === 'notes'"
          @click="side = side === 'notes' ? '' : 'notes'"
        >
          <StudyIcon name="notes" :size="16" />
          <span>笔记</span>
          <span v-if="pageNotes.length" class="count num">{{ pageNotes.length }}</span>
        </button>
        <PopMenu width="17rem">
          <template #trigger="{ toggle, open }">
            <button
              class="btn primary sm"
              :disabled="!pageReady || preparing"
              aria-haspopup="menu"
              :aria-expanded="open"
              @click="toggle"
            >
              <StudyIcon name="ai" :size="16" />
              {{ preparing ? '读取中…' : 'AI' }}
            </button>
          </template>
          <button
            v-for="item in aiItems"
            :key="item.task"
            role="menuitem"
            @click="ai(item.task, item.auto)"
          >
            <StudyIcon :name="item.icon" :size="15" />
            <span class="item-text">
              <b>{{ item.name }}</b>
              <small>{{ item.desc }}</small>
            </span>
          </button>
        </PopMenu>
      </div>
    </header>
    <div v-if="searchOpen && count" class="search-bar">
      <form class="row" @submit.prevent="find">
        <label class="sr-only" for="reader-search">搜索课件文字</label>
        <input
          id="reader-search"
          v-model="keyword"
          type="search"
          placeholder="搜索整份课件中的文字"
        />
        <button class="btn sm" :disabled="!keyword.trim()">查找</button>
      </form>
      <template v-if="hits.length">
        <span class="small">在 {{ hits.length }} 页找到：</span>
        <div class="hits">
          <button
            v-for="n in hits.slice(0, 30)"
            :key="n"
            class="chip num"
            :aria-pressed="n === page"
            @click="go(n)"
          >
            {{ n }}
          </button>
        </div>
        <button class="btn ghost sm" @click="jumpHit(-1)">上一处</button>
        <button class="btn ghost sm" @click="jumpHit(1)">下一处</button>
      </template>
      <span v-else-if="searched" class="small muted">没有找到「{{ keyword }}」</span>
      <button class="btn ghost icon sm close" aria-label="关闭搜索" @click="searchOpen = false">
        <StudyIcon name="close" :size="16" />
      </button>
    </div>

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
        @page-text="
          (t) => {
            pageText = t
            pageReady = true
          }
        "
        @error="pageReady = false"
      />
      <div v-else class="state"><div class="skeleton loading-sheet" /></div>

      <aside v-if="side === 'notes'" class="side" aria-label="页旁笔记">
        <div class="side-head">
          <div>
            <h2>第 {{ page }} 页的笔记</h2>
            <p class="small muted">这份课件共 {{ fileNotes }} 条笔记</p>
          </div>
          <button class="btn ghost icon sm" aria-label="收起笔记" @click="side = ''">
            <StudyIcon name="close" :size="16" />
          </button>
        </div>
        <div class="side-scroll">
          <article v-for="n in pageNotes" :key="n.id" class="pnote">
            <b>{{ n.title }}</b>
            <p>{{ n.content.length > 160 ? n.content.slice(0, 160) + '…' : n.content }}</p>
            <div class="row">
              <button class="btn ghost sm" @click="openEditor(n)">
                <StudyIcon name="edit" :size="14" />
                编辑
              </button>
              <RouterLink :to="'/notes/' + n.id" class="small">在笔记区打开</RouterLink>
              <span class="spacer" />
              <button
                class="btn ghost icon sm"
                :aria-label="'删除笔记 ' + n.title"
                @click="removeNote(n.id)"
              >
                <StudyIcon name="trash" :size="14" />
              </button>
            </div>
          </article>
          <p v-if="!pageNotes.length" class="small muted hint-empty">
            这一页还没有笔记。在下面写下要点，会自动钉在这一页。
          </p>
        </div>
        <div class="composer">
          <label class="sr-only" for="page-note">在这一页记笔记</label>
          <textarea
            id="page-note"
            v-model="draft"
            rows="4"
            placeholder="在这一页记点什么……第一行会作为标题"
            @keydown="noteKey"
          />
          <div class="row">
            <span class="small muted">Ctrl + Enter 保存</span>
            <span class="spacer" />
            <button
              class="btn ghost icon sm"
              aria-label="用完整编辑器写"
              title="用完整编辑器写：标题、标签、课程、Markdown 预览"
              @click="openEditor()"
            >
              <StudyIcon name="expand" :size="14" />
            </button>
            <button
              class="btn ghost sm"
              :disabled="!pageReady || preparing"
              @click="ai('slideToNote')"
            >
              <StudyIcon name="ai" :size="14" />
              AI 起草
            </button>
            <button class="btn primary sm" :disabled="!draft.trim()" @click="saveNote">保存</button>
          </div>
        </div>
      </aside>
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
  height: 100vh;
}
.bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--line);
  background: var(--glass-strong);
  backdrop-filter: blur(16px) saturate(1.4);
  flex-wrap: wrap;
}
.left {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex: 1 1 14rem;
  min-width: 0;
}
.title {
  display: grid;
  min-width: 0;
  line-height: 1.25;
}
.title h1 {
  font-size: 1rem;
  font-weight: 650;
  letter-spacing: 0;
}
.course {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--muted);
}
.pager {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}
.page-box {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.9rem;
  color: var(--muted);
}
.page-box input {
  width: 3.6rem !important;
  min-height: 32px !important;
  padding: 0.2rem 0.35rem !important;
  text-align: center;
}
.right {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.zoom {
  display: flex;
  align-items: center;
  gap: 0.1rem;
  margin-right: 0.25rem;
}
.zoom select {
  width: auto !important;
  min-height: 32px !important;
  padding: 0.2rem 0.4rem !important;
  font-size: 0.85rem;
}
.btn.on {
  background: var(--pine-soft);
  border-color: transparent;
  color: var(--pine-ink);
}
.btn.timer {
  background: var(--marker-soft);
  border-color: transparent;
  color: var(--marker-ink);
  font-size: 0.95rem;
}
.count {
  min-width: 1.2rem;
  padding: 0 0.3rem;
  border-radius: 6px;
  background: var(--marker);
  color: var(--on-marker);
  font-size: 0.75rem;
}
.search-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--line);
  background: var(--surface-2);
}
.search-bar form input {
  width: 16rem;
  min-height: 34px !important;
}
.hits {
  display: flex;
  gap: 0.3rem;
  flex-wrap: wrap;
  max-width: 40rem;
}
.hits .chip {
  min-height: 26px;
  padding: 0 0.55rem;
}
.close {
  margin-left: auto;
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
.side {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  border-left: 1px solid var(--line);
  background: var(--surface);
}
.side-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.9rem 0.9rem 0.6rem;
}
.side-head h2 {
  font-size: 0.98rem;
}
.side-scroll {
  overflow: auto;
  padding: 0 0.9rem 0.75rem;
  display: grid;
  align-content: start;
  gap: 0.55rem;
}
.pnote {
  padding: 0.65rem 0.75rem 0.35rem;
  border-radius: var(--r-md);
  background: var(--marker-soft);
  border: 1px solid color-mix(in srgb, var(--marker) 35%, transparent);
}
.pnote p {
  font-size: 0.86rem;
  color: var(--ink-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin-top: 0.15rem;
}
.hint-empty {
  padding: 0.5rem 0;
}
.composer {
  display: grid;
  gap: 0.45rem;
  padding: 0.75rem 0.9rem;
  border-top: 1px solid var(--line);
}
.composer textarea {
  resize: none;
  font-size: 0.9rem;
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
  .body.with-side {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) minmax(0, 55%);
  }
  .side {
    border-left: 0;
    border-top: 1px solid var(--line);
  }
  .wide-only {
    display: none !important;
  }
  .zoom {
    display: none;
  }
}
@media (max-width: 639px) {
  .reader {
    height: calc(100dvh - 52px - 62px - env(safe-area-inset-bottom));
  }
  .bar {
    gap: 0.4rem;
  }
  .left {
    flex-basis: 100%;
  }
  .pager {
    margin-right: auto;
  }
}
</style>
