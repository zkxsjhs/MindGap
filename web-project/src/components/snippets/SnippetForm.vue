<!-- 代码表单保留换行和缩进，校验标题与正文后再提交。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Snippet } from '../../types/models'
import { useScheduleStore } from '../../stores/schedule'
const props = defineProps<{ snippet?: Snippet }>()
const emit = defineEmits<{ save: [snippet: Snippet]; cancel: [] }>()
const schedule = useScheduleStore()
const title = ref(props.snippet?.title ?? '')
const language = ref(props.snippet?.language ?? 'JavaScript')
const description = ref(props.snippet?.description ?? '')
const code = ref(props.snippet?.code ?? '')
const courseId = ref(props.snippet?.courseId ?? '')
const tags = ref(props.snippet?.tags.join('，') ?? '')
const dirty = ref(false)
const error = computed(() =>
  !title.value.trim() ? '请填写片段标题' : !code.value.trim() ? '请填写代码内容' : '',
)
function save() {
  dirty.value = true
  if (error.value) return
  const now = Date.now()
  emit('save', {
    id: props.snippet?.id ?? crypto.randomUUID(),
    title: title.value.trim(),
    language: language.value,
    description: description.value.trim(),
    code: code.value,
    courseId: courseId.value || undefined,
    tags: [
      ...new Set(
        tags.value
          .split(/[,，]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ],
    starred: props.snippet?.starred ?? false,
    useCount: props.snippet?.useCount ?? 0,
    createdAt: props.snippet?.createdAt ?? now,
    updatedAt: now,
  })
}
</script>
<template>
  <form class="edit-form" @submit.prevent="save" @input="dirty = true">
    <label>
      片段标题
      <input v-model="title" maxlength="120" />
    </label>
    <label>
      语言
      <select v-model="language">
        <option v-for="item in ['C++', 'Python', 'JavaScript', 'Java']" :key="item">
          {{ item }}
        </option>
      </select>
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
      说明
      <input v-model="description" />
    </label>
    <label>
      标签（逗号分隔）
      <input v-model="tags" />
    </label>
    <label>
      代码
      <textarea v-model="code" spellcheck="false" rows="9"></textarea>
    </label>
    <p v-if="dirty && error" role="alert">{{ error }}</p>
    <div class="toolbar">
      <button class="btn primary">保存片段</button>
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
  font-family: monospace;
}
</style>
