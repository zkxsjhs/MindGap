<!-- AI 草稿与业务仓库分开，只有用户编辑确认后才保存。 -->
<script setup lang="ts">
import { ref, computed } from 'vue'
import ImportPreview from '../schedule/ImportPreview.vue'
import { useNotesStore } from '../../stores/notes'
import { useSnippetsStore } from '../../stores/snippets'
import { useScheduleStore } from '../../stores/schedule'
import type { AiPayload } from '../../core/ai-context'
import type { Course } from '../../types/models'
import { toast } from '../../services/toast'
import type { Draft } from '../../ai/execute'
const props = defineProps<{ draft: Draft; payload: AiPayload }>()
const emit = defineEmits<{ done: [] }>()
const title = ref(props.draft.title),
  body = ref(props.draft.body)
const notes = useNotesStore(),
  snippets = useSnippetsStore(),
  schedule = useScheduleStore()
const blocked = computed(
  () => !body.value.trim() || (props.draft.task !== 'commentCode' && !title.value.trim()),
)
function courses(list: Course[]) {
  list.forEach((c) => schedule.saveCourse(c))
  toast('课程已导入')
  emit('done')
}
function save() {
  if (blocked.value) return
  const p = props.payload,
    now = Date.now()
  if (props.draft.task === 'commentCode') {
    const original = snippets.snippets.find((s) => s.id === p.id)
    if (!original) {
      toast('原代码片段已移除，请重新选择。')
      return
    }
    if (original.code !== p.code) {
      toast('原代码已经更新，请重新生成草稿。')
      return
    }
    snippets.saveSnippet({ ...original, code: body.value, updatedAt: now })
  } else {
    const original =
      props.draft.task === 'polishNote' ? notes.notes.find((n) => n.id === p.id) : undefined
    if (props.draft.task === 'polishNote' && !original) {
      toast('原笔记已移除，请重新选择。')
      return
    }
    if (original && original.content !== p.content) {
      toast('原笔记已经更新，请重新生成草稿。')
      return
    }
    notes.saveNote({
      id: original?.id ?? crypto.randomUUID(),
      title: title.value.trim(),
      content: body.value,
      tags: original?.tags ?? [],
      courseId: original?.courseId ?? p.courseId,
      createdAt: original?.createdAt ?? now,
      updatedAt: now,
      anchor:
        original?.anchor ?? (p.fileId && p.page ? { fileId: p.fileId, page: p.page } : undefined),
    })
  }
  toast('已保存确认后的内容')
  emit('done')
}
</script>
<template>
  <section class="draft">
    <h3>确认写入</h3>
    <ImportPreview
      v-if="draft.task === 'parseTimetable'"
      :initial-text="draft.body"
      @save="courses"
    />
    <form v-else class="stack" @submit.prevent="save">
      <label v-if="draft.task !== 'commentCode'">
        笔记标题
        <input v-model="title" required />
      </label>
      <label>
        可编辑草稿
        <textarea v-model="body" rows="7" required />
      </label>
      <button class="btn primary" :disabled="blocked">确认保存</button>
    </form>
    <button class="text-btn" @click="emit('done')">放弃草稿</button>
  </section>
</template>
