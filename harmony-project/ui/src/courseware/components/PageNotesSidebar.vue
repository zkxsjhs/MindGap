<!-- 本页笔记侧栏：展示钉在当前页的笔记，支持在页旁起草、保存、删除，或用完整编辑器接着写。 -->
<script setup lang="ts">
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import type { Note } from '../../shell/types/models'

const draft = defineModel<string>('draft', { required: true })
const props = defineProps<{
  page: number
  fileNotes: number
  notes: Note[]
  pageText: string
}>()
function quotePage() {
  const text = props.pageText.trim()
  if (!text) return
  const quote = text
    .split('\n')
    .map((line) => '> ' + line)
    .join('\n')
  draft.value = (draft.value.trim() || '第 ' + props.page + ' 页摘录') + '\n\n' + quote + '\n'
}
const emit = defineEmits<{
  close: []
  save: []
  remove: [id: string]
  edit: [note: Note]
  expand: []
}>()
// Ctrl + Enter 快速保存
function noteKey(event: KeyboardEvent) {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    emit('save')
  }
}
</script>
<template>
  <aside class="side" aria-label="页旁笔记">
    <div class="side-head">
      <div>
        <h2>第 {{ page }} 页的笔记</h2>
        <p class="small muted">这份课件共 {{ fileNotes }} 条笔记</p>
      </div>
      <button class="btn ghost icon sm" aria-label="收起笔记" @click="emit('close')">
        <StudyIcon name="close" :size="16" />
      </button>
    </div>
    <div class="side-scroll">
      <article v-for="n in notes" :key="n.id" class="pnote">
        <b>{{ n.title }}</b>
        <p>{{ n.content.length > 160 ? n.content.slice(0, 160) + '…' : n.content }}</p>
        <div class="row">
          <button class="btn ghost sm" @click="emit('edit', n)">
            <StudyIcon name="edit" :size="14" />
            编辑
          </button>
          <RouterLink :to="'/notes/' + n.id" class="small">在笔记区打开</RouterLink>
          <span class="spacer" />
          <button
            class="btn ghost icon sm"
            :aria-label="'删除笔记 ' + n.title"
            @click="emit('remove', n.id)"
          >
            <StudyIcon name="trash" :size="14" />
          </button>
        </div>
      </article>
      <p v-if="!notes.length" class="small muted hint-empty">
        这一页还没有笔记。在下面写下要点，会自动钉在这一页。
      </p>
    </div>
    <div class="composer">
      <label class="sr-only" for="page-note">在这一页记笔记</label>
      <textarea
        id="page-note"
        v-model="draft"
        rows="3"
        placeholder="在这一页记点什么……第一行会作为标题"
        @keydown="noteKey"
      />
      <div class="row">
        <button class="btn ghost sm" :disabled="!pageText.trim()" @click="quotePage">
          <StudyIcon name="quote" :size="14" />
          摘录本页
        </button>
        <span class="spacer" />
        <button
          class="btn ghost icon sm"
          aria-label="用完整编辑器写"
          title="用完整编辑器写：标题、标签、课程、Markdown 预览"
          @click="emit('expand')"
        >
          <StudyIcon name="expand" :size="14" />
        </button>
        <button class="btn primary sm" :disabled="!draft.trim()" @click="emit('save')">保存</button>
      </div>
    </div>
  </aside>
</template>
<style scoped>
.side {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  min-width: 0;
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
  min-width: 0;
  overflow-wrap: anywhere;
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
  background: linear-gradient(to bottom, var(--surface-2), var(--surface));
}
.composer textarea {
  resize: none;
  font-size: 0.9rem;
}
@media (max-width: 899px) {
  .side {
    border-left: 0;
    border-top: 1px solid var(--line);
    overflow: auto;
    grid-template-rows: auto minmax(3rem, 1fr) auto;
    border-radius: var(--r-lg) var(--r-lg) 0 0;
    box-shadow: var(--shadow-lift);
  }
  .side-head {
    align-items: center;
    padding: 0.5rem 0.8rem;
  }
  .side-head p {
    display: none;
  }
  .side-scroll {
    padding-bottom: 0.4rem;
  }
  .composer {
    padding: 0.55rem 0.8rem;
  }
  .composer textarea {
    min-height: 64px;
    max-height: 16dvh;
  }
  .pnote .row {
    flex-wrap: wrap;
    gap: 0.35rem;
  }
}
</style>
