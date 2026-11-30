<!-- 在阅读页里用完整的笔记编辑器写或改一条钉在当前页的笔记：标题、正文、课程、标签、Markdown 预览都能用。
     编辑器边写边自动保存；关闭弹窗前先把还没保存的内容写进去。 -->
<script setup lang="ts">
import { ref } from 'vue'
import BaseModal from '../../shell/components/base/BaseModal.vue'
import NoteEditor from '../../notes-code-ai/components/notes/NoteEditor.vue'
import { useNotesStore } from '../../notes-code-ai/stores/notes'
import { toastUndo } from '../../shell/services/toast'
import type { Note, NoteAnchor } from '../../shell/types/models'

const props = defineProps<{ note?: Note; anchor: NoteAnchor; courseId?: string }>()
const emit = defineEmits<{ close: [] }>()
const notes = useNotesStore()
const editor = ref<InstanceType<typeof NoteEditor>>()
const newId = crypto.randomUUID()

function save(note: Note) {
  notes.saveNote(note)
}
function remove(note: Note) {
  const removed = notes.removeNote(note.id)
  emit('close')
  if (removed) toastUndo('已删除「' + removed.title + '」', () => notes.saveNote(removed))
}
function close() {
  editor.value?.flush()
  emit('close')
}
</script>

<template>
  <BaseModal
    :title="(props.note ? '编辑' : '新建') + '第 ' + props.anchor.page + ' 页的笔记'"
    description="自动保存，关掉窗口也不会丢。"
    size="lg"
    @close="close"
  >
    <div class="page-note-editor">
      <NoteEditor
        ref="editor"
        :note="props.note"
        :new-id="props.note ? undefined : newId"
        :initial-course="props.courseId"
        :initial-anchor="props.anchor"
        @save="save"
        @remove="remove"
        @back="close"
      />
    </div>
  </BaseModal>
</template>

<style scoped>
.page-note-editor {
  display: flex;
  flex-direction: column;
  height: min(68vh, 38rem);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  overflow: hidden;
}
</style>
