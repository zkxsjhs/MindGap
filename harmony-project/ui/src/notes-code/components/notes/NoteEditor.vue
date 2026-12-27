<!-- 笔记编辑器：边写边自动保存（停笔 0.8 秒后），标题可以留空，自动取正文第一行。
     支持 Markdown 工具栏、编辑 / 分栏 / 预览三种视图、插入课件页和代码引用。 -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Note, NoteAnchor } from '../../../shell/types/models'
import { useScheduleStore } from '../../../timeline/stores/schedule'
import { useNotesStore } from '../../stores/notes'
import { useFilesStore } from '../../../courseware/stores/files'
import { useTextEdit } from '../../composables/useTextEdit'
import { titleFromContent } from '../../core/markdown/plain'
import { relativeTime } from '../../../timeline/core/time'
import { copyText, downloadText } from '../../../shell/services/download'
import { toast } from '../../../shell/services/toast'
import MarkdownPreview from './MarkdownPreview.vue'
import RefPicker from './RefPicker.vue'
import TagInput from '../../../shell/components/base/TagInput.vue'
import BaseModal from '../../../shell/components/base/BaseModal.vue'
import PopMenu from '../../../shell/components/base/PopMenu.vue'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'
import { userStorageKey } from '../../../shell/services/users'

type Mode = 'edit' | 'split' | 'preview'
const props = defineProps<{
  note?: Note
  newId?: string
  initialCourse?: string
  initialAnchor?: NoteAnchor
  initialContent?: string
  delay?: number
}>()
const emit = defineEmits<{ save: [note: Note]; remove: [note: Note]; back: [] }>()
const schedule = useScheduleStore()
const notes = useNotesStore()
const files = useFilesStore()

const id = props.note?.id ?? props.newId ?? crypto.randomUUID()
const createdAt = props.note?.createdAt ?? Date.now()
const title = ref('')
const content = ref('')
const courseId = ref('')
const tags = ref<string[]>([])
const anchor = ref<NoteAnchor>()
const pinned = ref(false)
const savedAt = ref(0)
const status = ref<'saved' | 'pending' | 'empty'>('empty')
let lastWritten = 0
let timer: ReturnType<typeof setTimeout> | undefined
// 载入数据时会改动下面这些值，但那不是用户的修改，不触发自动保存
let silent = false

function load(note?: Note) {
  title.value = note?.title ?? ''
  content.value = note?.content ?? props.initialContent ?? ''
  courseId.value = note?.courseId ?? props.initialCourse ?? ''
  tags.value = [...(note?.tags ?? [])]
  anchor.value = note?.anchor ?? props.initialAnchor
  pinned.value = !!note?.pinned
  savedAt.value = note?.updatedAt ?? 0
  lastWritten = note?.updatedAt ?? 0
  status.value = note ? 'saved' : 'empty'
}
load(props.note)

const area = ref<HTMLTextAreaElement>()
const titleInput = ref<HTMLInputElement>()
const edit = useTextEdit(area, content)
const isBlank = computed(() => !title.value.trim() && !content.value.trim())
const exists = computed(() => notes.notes.some((n) => n.id === id))
const words = computed(() => content.value.replace(/\s/g, '').length)
const tagPool = computed(() => [...new Set(notes.notes.flatMap((n) => n.tags))])
const anchorFile = computed(() => files.files.find((f) => f.id === anchor.value?.fileId))

function build(): Note {
  return {
    id,
    title: title.value.trim() || titleFromContent(content.value) || '未命名笔记',
    content: content.value.replace(/\s+$/, ''),
    courseId: courseId.value || undefined,
    tags: tags.value,
    anchor: anchor.value,
    pinned: pinned.value || undefined,
    createdAt,
    updatedAt: Date.now(),
  }
}

// 立即写入（停笔、离开页面、按 Ctrl+S都会调用）
function flush() {
  clearTimeout(timer)
  timer = undefined
  if (status.value !== 'pending') return exists.value
  if (isBlank.value && !exists.value) {
    status.value = 'empty'
    return false
  }
  const note = build()
  lastWritten = note.updatedAt
  savedAt.value = note.updatedAt
  emit('save', note)
  status.value = 'saved'
  return true
}
function touch() {
  if (silent) return
  status.value = 'pending'
  clearTimeout(timer)
  timer = setTimeout(flush, props.delay ?? 800)
}
watch([title, content, courseId, tags, anchor, pinned], touch, { deep: true, flush: 'sync' })
function quietLoad(note?: Note) {
  clearTimeout(timer)
  silent = true
  load(note)
  silent = false
}
// 重新载入在别处更新的笔记
watch(
  () => props.note?.updatedAt,
  (updated) => {
    if (updated && updated !== lastWritten && props.note) quietLoad(props.note)
  },
)
const statusText = computed(() => {
  if (status.value === 'pending') return '正在保存…'
  if (status.value === 'empty') return '开始输入后自动保存'
  return '已保存 · ' + relativeTime(savedAt.value)
})

// ---------- 视图模式 ----------
const MODE_KEY = userStorageKey('note-mode')
function savedMode(): Mode {
  try {
    const m = localStorage.getItem(MODE_KEY)
    if (m === 'edit' || m === 'split' || m === 'preview') return m
  } catch {
    /* 浏览器禁止存储时使用默认值 */
  }
  return typeof window !== 'undefined' && window.innerWidth >= 1280 ? 'split' : 'edit'
}
const mode = ref<Mode>(props.note ? savedMode() : 'edit')
watch(mode, (m) => {
  try {
    localStorage.setItem(MODE_KEY, m)
  } catch {
    /* 忽略 */
  }
  if (m !== 'preview') void nextTick(() => area.value?.focus())
})

// ---------- 工具栏 ----------
const tools = [
  { icon: 'heading', label: '标题', run: () => edit.prefixLines('## ') },
  { icon: 'bold', label: '加粗 (Ctrl+B)', run: () => edit.wrap('**', '**', '重点') },
  { icon: 'list', label: '列表', run: () => edit.prefixLines('- ') },
  { icon: 'task', label: '待办', run: () => edit.prefixLines('- [ ] ') },
  { icon: 'quote', label: '引用', run: () => edit.prefixLines('> ') },
  { icon: 'snippets', label: '代码块', run: () => edit.wrap('```\n', '\n```', '代码') },
]
const picking = ref(false)
function pickRef(text: string) {
  picking.value = false
  if (mode.value === 'preview') mode.value = 'edit'
  void nextTick(() => edit.insert(text + ' '))
}

function keydown(event: KeyboardEvent) {
  const mod = event.ctrlKey || event.metaKey
  if (mod && event.key.toLowerCase() === 'b') {
    event.preventDefault()
    edit.wrap('**', '**', '重点')
  } else if (event.key === 'Enter' && !event.shiftKey && !mod && !event.isComposing) {
    if (edit.newline(true)) event.preventDefault()
  }
}
function titleKey(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault()
    if (mode.value === 'preview') mode.value = 'edit'
    void nextTick(() => area.value?.focus())
  }
}
function globalKey(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    flush()
  }
}

async function exportMd() {
  const note = build()
  const name = note.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || '笔记'
  try {
    await downloadText(
      '# ' + note.title + '\n\n' + note.content + '\n',
      name + '.md',
      'text/markdown;charset=utf-8',
    )
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return
    toast(e instanceof Error ? e.message : '导出失败，请重试', { tone: 'error' })
  }
}
async function copyAll() {
  try {
    await copyText(content.value)
    toast('已复制正文', { tone: 'success' })
  } catch {
    toast('无法写入剪贴板', { tone: 'error' })
  }
}
function remove() {
  clearTimeout(timer)
  status.value = 'saved'
  emit('remove', build())
}

function saveOnHide() {
  if (document.hidden) flush()
}
onMounted(() => {
  document.addEventListener('visibilitychange', saveOnHide)
  window.addEventListener('pagehide', flush)
  window.addEventListener('keydown', globalKey)
  if (!props.note) {
    void nextTick(() => {
      const target = props.initialAnchor || props.initialContent ? area.value : titleInput.value
      target?.focus()
      if (target === area.value && area.value)
        area.value.setSelectionRange(content.value.length, content.value.length)
    })
  }
})
onBeforeUnmount(() => {
  flush()
  document.removeEventListener('visibilitychange', saveOnHide)
  window.removeEventListener('pagehide', flush)
  window.removeEventListener('keydown', globalKey)
})
defineExpose({ flush, id })
</script>

<template>
  <section class="editor" :class="'mode-' + mode">
    <header class="bar">
      <button class="btn ghost icon back" aria-label="返回笔记列表" @click="emit('back')">
        <StudyIcon name="back" :size="18" />
      </button>
      <span class="status small" :class="'st-' + status" role="status">
        <i v-if="status === 'pending'" class="pulse" />
        <span class="status-label">{{ statusText }}</span>
        <span class="short-status">
          {{ status === 'pending' ? '保存中' : status === 'saved' ? '已保存' : '自动保存' }}
        </span>
      </span>
      <span class="spacer" />
      <div class="seg mode" role="group" aria-label="视图">
        <button :aria-pressed="mode === 'edit'" title="只看编辑区" @click="mode = 'edit'">
          编辑
        </button>
        <button
          class="wide-only"
          :aria-pressed="mode === 'split'"
          title="左边写，右边看效果"
          @click="mode = 'split'"
        >
          分栏
        </button>
        <button :aria-pressed="mode === 'preview'" title="只看排版效果" @click="mode = 'preview'">
          预览
        </button>
      </div>
      <button
        class="btn ghost icon"
        :class="{ pinned }"
        :aria-pressed="pinned"
        :title="pinned ? '取消置顶' : '置顶'"
        :aria-label="pinned ? '取消置顶' : '置顶'"
        @click="pinned = !pinned"
      >
        <StudyIcon name="pin" :size="17" />
      </button>
      <PopMenu width="12rem">
        <template #trigger="{ toggle, open }">
          <button
            class="btn ghost icon"
            aria-label="更多操作"
            aria-haspopup="menu"
            :aria-expanded="open"
            @click="toggle"
          >
            <StudyIcon name="more" :size="18" />
          </button>
        </template>
        <button role="menuitem" :disabled="isBlank" @click="exportMd">
          <StudyIcon name="download" :size="15" />
          导出 Markdown
        </button>
        <button role="menuitem" :disabled="!content" @click="copyAll">
          <StudyIcon name="copy" :size="15" />
          复制正文
        </button>
        <hr />
        <button role="menuitem" class="danger-item" @click="remove">
          <StudyIcon name="trash" :size="15" />
          删除笔记
        </button>
      </PopMenu>
    </header>

    <div class="sheet">
      <input
        ref="titleInput"
        v-model="title"
        class="title"
        maxlength="120"
        placeholder="标题（可不填，自动取第一行）"
        aria-label="笔记标题"
        @keydown="titleKey"
      />
      <div class="meta">
        <label class="course-pick" :style="{ '--c': schedule.courseColor(courseId) }">
          <span class="dot" />
          <select v-model="courseId" aria-label="关联课程">
            <option value="">不关联课程</option>
            <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
        <RouterLink
          v-if="anchor && anchorFile"
          class="chip anchor"
          :to="{ path: '/reader/' + anchor.fileId, query: { page: anchor.page } }"
          :title="'回到 ' + anchorFile.name + ' 第 ' + anchor.page + ' 页'"
        >
          <StudyIcon name="file" :size="13" />
          <span class="ellipsis">{{ anchorFile.name }}</span>
          · 第 {{ anchor.page }} 页
        </RouterLink>
        <span v-else-if="anchor" class="chip anchor gone">
          课件已删除 · 第 {{ anchor.page }} 页
        </span>
        <TagInput v-model="tags" class="tags" :suggestions="tagPool" placeholder="＃ 添加标签" />
      </div>

      <div class="tools" role="toolbar" aria-label="格式">
        <button
          v-for="t in tools"
          :key="t.icon"
          class="btn ghost icon sm"
          :title="t.label"
          :aria-label="t.label"
          :disabled="mode === 'preview'"
          @click="t.run"
        >
          <StudyIcon :name="t.icon" :size="16" />
        </button>
        <span class="sep" />
        <button
          class="btn ghost sm insert"
          aria-label="插入引用"
          aria-haspopup="dialog"
          :aria-expanded="picking"
          @click="picking = true"
        >
          <StudyIcon name="link" :size="15" />
          <span class="insert-label">插入引用</span>
        </button>
        <BaseModal v-if="picking" size="sm" title="插入引用" @close="picking = false">
          <RefPicker :anchor-file="anchor?.fileId" :anchor-page="anchor?.page" @pick="pickRef" />
        </BaseModal>
        <span class="spacer" />
        <span class="muted small num words">{{ words }} 字</span>
      </div>

      <div class="body">
        <textarea
          v-show="mode !== 'preview'"
          ref="area"
          v-model="content"
          class="text"
          spellcheck="false"
          aria-label="笔记正文（Markdown）"
          placeholder="开始记录……&#10;&#10;支持 Markdown：## 标题、- 列表、- [ ] 待办、**加粗**、```代码```&#10;点上方「插入引用」可以链接到课件某一页或代码库里的片段。"
          @keydown="keydown"
        ></textarea>
        <div v-if="mode !== 'edit'" class="preview" aria-label="预览">
          <h1 v-if="mode === 'preview' && (title || content)" class="preview-title">
            {{ title.trim() || titleFromContent(content) }}
          </h1>
          <MarkdownPreview :content="content" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}
.bar {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid var(--line);
}
.back {
  display: none;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--muted);
  white-space: nowrap;
  min-width: 0;
  overflow: hidden;
}
.short-status {
  display: none;
}
.pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--warning);
  animation: blink 1s infinite;
}
@keyframes blink {
  50% {
    opacity: 0.3;
  }
}
.pinned {
  color: var(--marker-ink);
  background: var(--marker-soft) !important;
}
.sheet {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 1rem clamp(0.9rem, 2.5vw, 1.75rem) 0;
}
.title {
  border: 0 !important;
  box-shadow: none !important;
  padding: 0.2rem 0 !important;
  min-height: 0 !important;
  font-size: 1.55rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  background: transparent !important;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin: 0.45rem 0 0.6rem;
}
.course-pick {
  position: relative;
  display: inline-flex;
  align-items: center;
  max-width: 100%;
}
.course-pick .dot {
  position: absolute;
  left: 0.7rem;
  background: var(--c, var(--line-strong));
  pointer-events: none;
}
.course-pick select {
  width: auto;
  max-width: 100%;
  min-height: 32px;
  padding: 0.2rem 1.6rem 0.2rem 1.6rem;
  border-radius: 999px;
  font-size: 0.85rem;
  background: var(--surface-2);
  border-color: var(--line);
}
.anchor {
  max-width: min(20rem, 100%);
  white-space: nowrap;
  min-height: 32px;
  text-decoration: none;
  background: var(--surface-2);
}
.anchor .ellipsis {
  max-width: 11rem;
}
.anchor.gone {
  color: var(--muted);
}
.tags {
  flex: 1;
  min-width: 12rem;
}
.tools {
  display: flex;
  align-items: center;
  gap: 0.15rem;
  padding: 0.3rem 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.words {
  white-space: nowrap;
}
.sep {
  width: 1px;
  height: 18px;
  margin: 0 0.35rem;
  background: var(--line);
}
.body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}
.mode-split .body {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.text {
  height: 100%;
  min-height: 0;
  resize: none;
  border: 0 !important;
  box-shadow: none !important;
  border-radius: 0;
  padding: 1rem 0 3rem !important;
  background: transparent !important;
  font-family: var(--font-code);
  font-size: 0.93rem;
  line-height: 1.8;
  tab-size: 4;
}
.preview {
  min-height: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  overflow: auto;
  padding: 1rem 0 3rem;
}
.mode-split .preview {
  padding-left: 1.25rem;
  border-left: 1px solid var(--line);
}
.mode-split .text {
  padding-right: 1.25rem !important;
}
.preview-title {
  font-size: 1.55rem;
  margin-bottom: 0.8rem;
}
@media (max-width: 1099px) {
  .wide-only {
    display: none;
  }
  .mode-split .body {
    grid-template-columns: minmax(0, 1fr);
  }
  .mode-split .preview {
    display: none;
  }
}
@media (max-width: 899px) {
  .back {
    display: inline-flex;
  }
  .title {
    font-size: 1.3rem;
  }
}
@media (max-width: 520px) {
  .status-label {
    display: none;
  }
  .short-status {
    display: block;
    font-size: 0.75rem;
  }
  .st-saved .short-status {
    color: var(--pine);
  }
  .bar {
    gap: 0.25rem;
    padding: 0.5rem;
  }
  .sheet {
    padding: 0.6rem 0.8rem 0;
    overflow-y: auto;
  }
  .body {
    min-height: 9rem;
  }
  .meta {
    gap: 0.35rem;
  }
  .title {
    flex-shrink: 0;
    font-size: 1.1rem;
  }
  .mode button {
    padding: 0.3rem 0.6rem;
  }
  .tools {
    overflow-x: auto;
    flex-shrink: 0;
    scrollbar-width: none;
    gap: 0.05rem;
  }
  .tools .btn {
    flex-shrink: 0;
    min-height: 36px;
  }
  .tools .btn.icon {
    width: 35px;
  }
  .tools .insert {
    padding: 0 0.45rem;
    background: var(--tone-soft);
    color: var(--ink);
  }
  .words,
  .sep {
    display: none;
  }
}
@media (max-width: 359px) {
  .status {
    display: none;
  }
  .tools .insert {
    width: 39px;
  }
  .insert-label {
    display: none;
  }
}
</style>
