<!-- 标签输入：回车或逗号添加，退格删除最后一个；可以从已有标签中点选。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import StudyIcon from './StudyIcon.vue'

const props = defineProps<{ suggestions?: string[]; placeholder?: string; label?: string }>()
const tags = defineModel<string[]>({ required: true })
const text = ref('')
const focused = ref(false)
const options = computed(() =>
  (props.suggestions ?? [])
    .filter((t) => !tags.value.includes(t) && (!text.value || t.includes(text.value.trim())))
    .slice(0, 8),
)
function add(value = text.value) {
  const parts = value
    .split(/[,，、\s]+/)
    .map((t) => t.trim().slice(0, 20))
    .filter(Boolean)
  const next = [...tags.value]
  for (const part of parts) if (!next.includes(part)) next.push(part)
  if (next.length !== tags.value.length) tags.value = next.slice(0, 12)
  text.value = ''
}
function key(event: KeyboardEvent) {
  if ((event.key === 'Enter' || event.key === ',' || event.key === '，') && !event.isComposing) {
    event.preventDefault()
    add()
  } else if (event.key === 'Backspace' && !text.value && tags.value.length) {
    tags.value = tags.value.slice(0, -1)
  }
}
function remove(tag: string) {
  tags.value = tags.value.filter((t) => t !== tag)
}
function blur() {
  if (text.value.trim()) add()
  setTimeout(() => (focused.value = false), 150)
}
</script>
<template>
  <div class="tag-input" :class="{ focused }">
    <span v-for="t in tags" :key="t" class="tag">
      #{{ t }}
      <button type="button" :aria-label="'移除标签 ' + t" @click="remove(t)">
        <StudyIcon name="close" :size="11" :stroke="2.4" />
      </button>
    </span>
    <input
      v-model="text"
      :aria-label="label || '添加标签'"
      :placeholder="tags.length ? '' : placeholder || '添加标签，回车确认'"
      @keydown="key"
      @focus="focused = true"
      @blur="blur"
    />
    <div v-if="focused && options.length" class="options">
      <button v-for="o in options" :key="o" type="button" class="chip" @mousedown.prevent="add(o)">
        #{{ o }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.tag-input {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  min-height: 36px;
  padding: 0.2rem 0.4rem;
  border: 1px solid transparent;
  border-radius: var(--r-md);
}
.tag-input:hover,
.tag-input.focused {
  border-color: var(--line-strong);
  background: var(--surface);
}
.tag {
  gap: 0.15rem;
  padding-right: 0.2rem;
}
.tag button {
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  padding: 2px;
  border-radius: 50%;
  color: var(--muted);
}
.tag button:hover {
  background: var(--line);
}
input {
  flex: 1;
  min-width: 6rem;
  border: 0 !important;
  box-shadow: none !important;
  min-height: 28px !important;
  padding: 0.1rem 0.2rem !important;
  background: transparent !important;
  font-size: 0.86rem;
}
.options {
  position: absolute;
  left: 0;
  top: calc(100% + 4px);
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  max-width: 22rem;
  padding: 0.5rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  box-shadow: var(--shadow-2);
}
.options .chip {
  min-height: 26px;
  font-size: 0.8rem;
}
</style>
