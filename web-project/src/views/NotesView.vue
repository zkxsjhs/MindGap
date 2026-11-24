<!-- 笔记列表负责查询与导航，编辑器负责收集输入，预览组件负责安全渲染。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { queryList } from '../core/query'
import { anchorLabel } from '../core/markdown/references'
import { useNotesStore } from '../stores/notes'
import { useFilesStore } from '../stores/files'
import { useScheduleStore } from '../stores/schedule'
import { toast } from '../services/toast'
import type { Note } from '../types/models'
import BaseModal from '../components/base/BaseModal.vue'
import ListPager from '../components/notes/ListPager.vue'
import NoteEditor from '../components/notes/NoteEditor.vue'
import MarkdownPreview from '../components/notes/MarkdownPreview.vue'

const route = useRoute()
const router = useRouter()
const store = useNotesStore()
const files = useFilesStore()
const schedule = useScheduleStore()
const keyword = ref('')
const course = ref('')
const order = ref<'asc' | 'desc'>('desc')
const page = ref(1)
const composing = ref(false)
const expanded = ref('')
const selected = computed(() => store.notes.find((note) => note.id === route.query.edit))
const rows = computed(() =>
  queryList(
    store.notes.filter((note) => !course.value || note.courseId === course.value),
    {
      keyword: keyword.value,
      fields: ['title', 'content', 'tags'],
      sortBy: 'updatedAt',
      order: order.value,
      page: page.value,
      pageSize: 6,
    },
  ),
)
watch([keyword, course, order], () => {
  page.value = 1
})

function closeEditor() {
  composing.value = false
  if (route.query.edit) void router.replace({ path: '/notes' })
}
function save(note: Note) {
  store.saveNote(note)
  closeEditor()
  toast('笔记已保存')
}
function remove(note: Note) {
  if (!window.confirm('删除笔记「' + note.title + '」？')) return
  store.removeNote(note.id)
  toast('笔记已删除')
}
function ask(task: string, note: Note) {
  window.dispatchEvent(
    new CustomEvent('study-ai', { detail: { task, kind: 'note', payload: note } }),
  )
}
function recoverEmpty() {
  if (!store.notes.length) composing.value = true
  else {
    keyword.value = ''
    course.value = ''
  }
}
</script>
<template>
  <main class="page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">学习记录</p>
        <h1>笔记区</h1>
      </div>
      <button class="btn primary" @click="composing = true">＋ 新建笔记</button>
    </header>
    <div class="panel filters">
      <label>
        搜索笔记
        <input v-model="keyword" type="search" placeholder="标题、正文或标签" />
      </label>
      <label>
        课程
        <select v-model="course">
          <option value="">全部课程</option>
          <option v-for="item in schedule.courses" :key="item.id" :value="item.id">
            {{ item.name }}
          </option>
        </select>
      </label>
      <label>
        更新时间
        <select v-model="order">
          <option value="desc">最近优先</option>
          <option value="asc">最早优先</option>
        </select>
      </label>
    </div>
    <p v-if="route.query.edit && !selected" role="status">这条笔记已删除或链接无效。</p>
    <div class="note-grid">
      <article v-for="note in rows.list" :key="note.id" class="panel note-card">
        <div class="meta">
          {{ schedule.courses.find((item) => item.id === note.courseId)?.name ?? '自由笔记' }} ·
          {{ new Date(note.updatedAt).toLocaleDateString('zh-CN') }}
        </div>
        <h2>
          <button
            :aria-expanded="expanded === note.id"
            @click="expanded = expanded === note.id ? '' : note.id"
          >
            {{ note.title }}
          </button>
        </h2>
        <MarkdownPreview v-if="expanded === note.id" :content="note.content" />
        <p v-else class="excerpt">{{ note.content }}</p>
        <div class="chips">
          <span v-for="tag in note.tags" :key="tag" class="pill">{{ tag }}</span>
          <template v-if="note.anchor">
            <RouterLink
              v-if="files.files.some((item) => item.id === note.anchor?.fileId)"
              :to="{ path: '/reader/' + note.anchor.fileId, query: { page: note.anchor.page } }"
            >
              回到课件 · {{ anchorLabel(note.anchor, files.files) }}
            </RouterLink>
            <small v-else>课件已删除</small>
          </template>
        </div>
        <div class="toolbar">
          <button class="btn" @click="router.push({ path: '/notes', query: { edit: note.id } })">
            编辑
          </button>
          <button class="btn" @click="ask('summarizeNote', note)">AI 总结</button>
          <button class="btn" @click="remove(note)">删除</button>
        </div>
        <div v-if="expanded === note.id" class="toolbar">
          <button
            v-for="action in [
              { id: 'polishNote', name: '润色' },
              { id: 'outlineNote', name: '列提纲' },
              { id: 'quizFromNote', name: '出自测题' },
            ]"
            :key="action.id"
            class="btn"
            @click="ask(action.id, note)"
          >
            {{ action.name }}
          </button>
        </div>
      </article>
    </div>
    <div v-if="!rows.total" class="panel">
      <h2>{{ store.notes.length ? '没有匹配的笔记' : '还没有笔记' }}</h2>
      <button class="btn" @click="recoverEmpty">
        {{ store.notes.length ? '清除筛选' : '写第一篇笔记' }}
      </button>
    </div>
    <ListPager
      v-bind="{ page: rows.page, pageCount: rows.pageCount, total: rows.total }"
      @change="page = $event"
    />
    <BaseModal
      v-if="composing || selected"
      :title="selected ? '编辑笔记' : '新建笔记'"
      @close="closeEditor"
    >
      <NoteEditor :key="selected?.id" :note="selected" @save="save" @cancel="closeEditor" />
    </BaseModal>
  </main>
</template>
<style scoped>
.filters,
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  align-items: end;
}
.filters {
  margin-bottom: 1.2rem;
}
.filters label {
  display: grid;
  gap: 0.3rem;
  flex: 1 1 9rem;
  min-width: 0;
}
.note-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
  gap: 1rem;
  align-items: start;
}
.note-card {
  min-width: 0;
  display: grid;
  gap: 0.65rem;
}
.note-card h2,
.excerpt {
  margin: 0;
}
.note-card h2 button {
  color: inherit;
  background: none;
  border: 0;
  text-align: left;
  font: inherit;
  cursor: pointer;
  padding: 0;
}
.meta {
  font-size: 0.78rem;
  color: #596c5f;
}
.excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: #536457;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
</style>
