<!-- 路由始终携带文件和页码，页旁笔记、专注和 AI 均从同一阅读位置取上下文。 -->
<script setup lang="ts">
import { ref, shallowRef, computed, watch, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EngineViewer from '../components/reader/EngineViewer.vue'
import NoteEditor from '../components/notes/NoteEditor.vue'
import BaseModal from '../components/base/BaseModal.vue'
import { useFilesStore } from '../stores/files'
import { useNotesStore } from '../stores/notes'
import { useTimerStore } from '../stores/timer'
import { readFile } from '../services/fileStore'
import { toast } from '../services/toast'
import type { Note } from '../types/models'
import type { Task } from '../ai/prompts'
const route = useRoute(),
  router = useRouter(),
  files = useFilesStore(),
  notes = useNotesStore(),
  timer = useTimerStore()
const file = computed(() => files.files.find((f) => f.id === route.params.fileId))
const page = computed(() =>
  Math.max(1, Math.trunc(Number(route.query.page) || file.value?.lastPage || 1)),
)
const source = shallowRef<Blob | string>(),
  viewer = ref<InstanceType<typeof EngineViewer>>(),
  count = ref(0),
  pageText = ref(''),
  error = ref('')
const edit = ref(false),
  showMobile = ref(false),
  preparing = ref(false),
  pageReady = ref(false)
const pageNotes = computed(() =>
  notes.notes.filter((n) => n.anchor?.fileId === file.value?.id && n.anchor?.page === page.value),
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
  showMobile.value = false
  edit.value = false
  if (!file.value) return
  try {
    const blob = await readFile(file.value.id)
    if (id === loadId) source.value = blob
  } catch (e) {
    if (id === loadId) error.value = e instanceof Error ? e.message : '读取失败，请重试。'
  }
}
watch(() => route.params.fileId, open, { immediate: true })
watch(page, () => {
  actionId++
  preparing.value = false
})
onBeforeUnmount(() => {
  loadId++
  actionId++
})
function moved(p: number) {
  if (!file.value) return
  files.mark(file.value.id, p, count.value)
  if (String(route.query.page) !== String(p))
    void router.replace({ path: route.path, query: { page: p } })
}
function focus() {
  if (!file.value) return
  timer.dispatch({
    type: 'start',
    title: file.value.name,
    courseId: file.value.courseId,
    fileId: file.value.id,
  })
  toast('已为这份课件开始专注')
}
function save(note: Note) {
  notes.saveNote({ ...note, courseId: note.courseId ?? file.value?.courseId })
  edit.value = false
  toast('笔记已钉在本页')
}
async function ai(task: Task) {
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
    window.dispatchEvent(
      new CustomEvent('study-ai', {
        detail: {
          task,
          kind: 'slide',
          payload: {
            title: f.name,
            courseId: f.courseId,
            fileId: f.id,
            page: p,
            text: pageText.value,
            neighbors,
            readPages,
          },
        },
      }),
    )
  } catch {
    toast('提取页面文字失败，请重新打开课件后重试。')
  } finally {
    if (id === actionId) preparing.value = false
  }
}
</script>
<template>
  <main class="page reading">
    <header class="page-heading">
      <div>
        <RouterLink class="eyebrow" to="/library">← 课件库</RouterLink>
        <h1>{{ file?.name || '课件已删除' }}</h1>
      </div>
      <div v-if="file" class="toolbar">
        <button v-if="timer.timerState.phase === 'idle'" class="btn" @click="focus">
          开始专注
        </button>
        <RouterLink v-else class="btn" to="/focus">查看专注</RouterLink>
        <button class="btn primary" :disabled="!pageReady || preparing" @click="ai('explainSlide')">
          {{ preparing ? '正在读取…' : 'AI 讲解本页' }}
        </button>
      </div>
    </header>
    <p v-if="!file" class="empty">
      对应课件已移除，笔记仍保存在笔记区。
      <RouterLink to="/library">返回课件库</RouterLink>
    </p>
    <p v-else-if="error" role="alert">
      {{ error }}
      <button class="btn" @click="open">重新打开</button>
    </p>
    <p v-else-if="!source" role="status">正在读取课件…</p>
    <div v-else class="reader-layout">
      <div class="panel viewer">
        <EngineViewer
          ref="viewer"
          :source="source"
          :type="file.type === 'pdf' ? 'pdf' : 'pptx'"
          :page="page"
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
      </div>
      <button class="btn mobile-note" @click="showMobile = true">
        本页笔记 · {{ pageNotes.length }}
      </button>
      <component
        :is="showMobile ? BaseModal : 'aside'"
        v-bind="showMobile ? { title: '本页笔记' } : {}"
        class="panel note-side"
        :class="{ opened: showMobile }"
        @close="showMobile = false"
      >
        <p class="eyebrow">第 {{ page }} 页</p>
        <h2>页旁笔记</h2>
        <RouterLink
          v-for="n in pageNotes"
          :key="n.id"
          class="anchor-note"
          :to="'/notes?edit=' + n.id"
        >
          <b>{{ n.title }}</b>
          <p>{{ n.content.slice(0, 100) }}</p>
        </RouterLink>
        <p v-if="!pageNotes.length" class="muted">这一页还没有笔记。</p>
        <button class="btn" :disabled="!count" @click="edit = true">＋ 写本页笔记</button>
        <hr />
        <button class="text-btn" :disabled="!pageReady || preparing" @click="ai('slideToNote')">
          AI 生成笔记草稿
        </button>
        <button class="text-btn" :disabled="!pageReady || preparing" @click="ai('summarizeDeck')">
          总结整份课件
        </button>
      </component>
    </div>
    <BaseModal v-if="edit && file" title="写本页笔记" @close="edit = false">
      <NoteEditor :anchor="{ fileId: file.id, page }" @save="save" @cancel="edit = false" />
    </BaseModal>
  </main>
</template>
<style scoped src="../styles/reader-layout.css"></style>
