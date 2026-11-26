<!-- AI 草稿与业务仓库分开，只有用户编辑确认后才保存。 -->
<script setup lang="ts">
import { ref, computed } from 'vue'
import ImportPreview from '../../../timeline/components/schedule/ImportPreview.vue'
import { useNotesStore } from '../../stores/notes'
import { useSnippetsStore } from '../../stores/snippets'
import { useScheduleStore } from '../../../timeline/stores/schedule'
import type { AiPayload } from '../../core/ai-context'
import type { Course } from '../../../shell/types/models'
import { toast } from '../../../shell/services/toast'
import type { Draft } from '../../ai/execute'
const props = defineProps<{ draft: Draft; payload: AiPayload }>()
const emit = defineEmits<{ done: [] }>()
const title = ref(props.draft.title),
  body = ref(props.draft.body)
const notes = useNotesStore(),
  snippets = useSnippetsStore(),
  schedule = useScheduleStore()
const heading = computed(
  () =>
    ({
      parseTimetable: '确认导入课程',
      commentCode: '确认写回代码',
      polishNote: '确认更新笔记',
    })[props.draft.task] ?? '保存为笔记',
)
const confirmText = computed(() =>
  props.draft.task === 'commentCode'
    ? '写回代码片段'
    : props.draft.task === 'polishNote'
      ? '更新原笔记'
      : '保存笔记',
)
const blocked = computed(
  () => !body.value.trim() || (props.draft.task !== 'commentCode' && !title.value.trim()),
)
function courses(list: Course[]) {
  list.forEach((c) => schedule.saveCourse(c))
  toast('已导入 ' + list.length + ' 门课程', { tone: 'success' })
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
      pinned: original?.pinned,
      createdAt: original?.createdAt ?? now,
      updatedAt: now,
      anchor:
        original?.anchor ?? (p.fileId && p.page ? { fileId: p.fileId, page: p.page } : undefined),
    })
  }
  toast('已保存', { tone: 'success' })
  emit('done')
}
</script>
<template>
  <section class="draft">
    <header>
      <h3>{{ heading }}</h3>
      <p class="small muted">AI 生成的内容还没有保存。核对、修改后再确认。</p>
    </header>
    <ImportPreview
      v-if="draft.task === 'parseTimetable'"
      :initial-text="draft.body"
      @save="courses"
    />
    <form v-else class="stack tight" @submit.prevent="save">
      <label v-if="draft.task !== 'commentCode'" class="field">
        <span>笔记标题</span>
        <input v-model="title" required />
      </label>
      <label class="field">
        <span>{{ draft.task === 'commentCode' ? '带注释的代码' : '笔记正文' }}</span>
        <textarea
          v-model="body"
          rows="8"
          required
          :class="{ code: draft.task === 'commentCode' }"
        />
      </label>
      <div class="toolbar">
        <button class="btn primary" :disabled="blocked">{{ confirmText }}</button>
        <button type="button" class="btn ghost" @click="emit('done')">放弃草稿</button>
      </div>
    </form>
  </section>
</template>
<style scoped>
.draft {
  display: grid;
  gap: 0.75rem;
  padding: 1rem;
  border: 1px solid color-mix(in srgb, var(--marker) 60%, var(--line));
  border-radius: var(--r-lg);
  background: color-mix(in srgb, var(--marker-soft) 45%, var(--surface));
}
.draft header {
  display: grid;
  gap: 0.15rem;
}
textarea.code {
  font-family: var(--font-code);
  font-size: 0.85rem;
}
</style>
