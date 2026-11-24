<!-- 编辑器保留独立草稿。只有表单通过校验并保存时才更新仓库。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Note, NoteAnchor } from '../../types/models'
import { useScheduleStore } from '../../stores/schedule'
import { useSnippetsStore } from '../../stores/snippets'
import MarkdownPreview from './MarkdownPreview.vue'

const props = defineProps<{ note?: Note; anchor?: NoteAnchor }>()
const emit = defineEmits<{ save: [note: Note]; cancel: [] }>()
const schedule = useScheduleStore()
const library = useSnippetsStore()
const title = ref(props.note?.title ?? '')
const content = ref(props.note?.content ?? '')
const courseId = ref(props.note?.courseId ?? '')
const tags = ref(props.note?.tags.join('，') ?? '')
const snippetId = ref('')
const preview = ref(false)
const dirty = ref(false)
const error = computed(() =>
  !title.value.trim() ? '请写下笔记标题' : !content.value.trim() ? '请填写笔记正文' : '',
)

function insertReference() {
  if (!snippetId.value) return
  content.value += ' [[snippet:' + snippetId.value + ']]'
  snippetId.value = ''
}

function save() {
  dirty.value = true
  if (error.value) return
  const now = Date.now()
  emit('save', {
    id: props.note?.id ?? crypto.randomUUID(),
    title: title.value.trim(),
    content: content.value.trim(),
    courseId: courseId.value || undefined,
    tags: [
      ...new Set(
        tags.value
          .split(/[,，]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ],
    anchor: props.note?.anchor ?? props.anchor,
    createdAt: props.note?.createdAt ?? now,
    updatedAt: now,
  })
}
</script>
<template>
  <form class="edit-form" @submit.prevent="save" @input="dirty = true">
    <label>
      标题
      <input v-model="title" maxlength="120" placeholder="这次想记住什么？" />
    </label>
    <label>
      关联课程
      <select v-model="courseId">
        <option value="">不关联课程</option>
        <option v-for="course in schedule.courses" :key="course.id" :value="course.id">
          {{ course.name }}
        </option>
      </select>
    </label>
    <label>
      标签（逗号分隔）
      <input v-model="tags" placeholder="例如：课堂，复习" />
    </label>
    <label>
      正文
      <textarea v-model="content" rows="8" placeholder="支持 Markdown 和课件、代码引用"></textarea>
    </label>
    <label>
      插入代码引用
      <select v-model="snippetId" @change="insertReference">
        <option value="">选择代码片段</option>
        <option v-for="item in library.snippets" :key="item.id" :value="item.id">
          {{ item.title }}
        </option>
      </select>
    </label>
    <button type="button" class="btn" @click="preview = !preview">
      {{ preview ? '收起预览' : '预览排版' }}
    </button>
    <MarkdownPreview v-if="preview" :content="content" />
    <p v-if="dirty && error" role="alert">{{ error }}</p>
    <div class="toolbar">
      <button class="btn primary">保存笔记</button>
      <button type="button" class="btn" @click="emit('cancel')">取消</button>
    </div>
  </form>
</template>
<style scoped>
.edit-form,
.edit-form label {
  display: grid;
  gap: 0.45rem;
}
.edit-form {
  gap: 0.8rem;
}
textarea {
  resize: vertical;
}
</style>
