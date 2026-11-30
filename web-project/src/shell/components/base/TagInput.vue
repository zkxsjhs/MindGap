<!-- 标签输入：回车或逗号添加，退格删除最后一个，方向键或鼠标选择候选。 -->
<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import StudyIcon from './StudyIcon.vue'

const props = defineProps<{ suggestions?: string[]; placeholder?: string; label?: string }>()
const tags = defineModel<string[]>({ required: true })
const text = ref('')
const focused = ref(false)
const dismissed = ref(false)
const listId = useId()
const highlighted = ref('')
const options = computed(() =>
  [...new Set(props.suggestions)]
    .filter((t) => !tags.value.includes(t) && (!text.value || t.includes(text.value.trim())))
    .slice(0, 8),
)
const activeIndex = computed(() => options.value.indexOf(highlighted.value))
const expanded = computed(() => focused.value && !dismissed.value && options.value.length > 0)

function add(value = text.value) {
  const parts = value
    .split(/[,，、\s]+/)
    .map((t) => t.trim().slice(0, 20))
    .filter(Boolean)
  const next = [...tags.value]
  for (const part of parts) if (!next.includes(part)) next.push(part)
  if (next.length !== tags.value.length) tags.value = next.slice(0, 12)
  text.value = ''
  highlighted.value = ''
}
function key(event: KeyboardEvent) {
  if (event.isComposing) return
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.value.length) {
    event.preventDefault()
    dismissed.value = false
    const count = options.value.length
    const next =
      event.key === 'ArrowDown'
        ? (activeIndex.value + 1) % count
        : (activeIndex.value <= 0 ? count : activeIndex.value) - 1
    highlighted.value = options.value[next] ?? ''
  } else if (event.key === 'Enter' || event.key === ',' || event.key === '，') {
    event.preventDefault()
    const candidate =
      event.key === 'Enter' && expanded.value ? options.value[activeIndex.value] : undefined
    if (candidate === undefined) add()
    else choose(candidate)
  } else if (event.key === 'Escape' && expanded.value) {
    event.preventDefault()
    event.stopPropagation()
    dismissed.value = true
    highlighted.value = ''
  } else if (event.key === 'Backspace' && !text.value && tags.value.length) {
    tags.value = tags.value.slice(0, -1)
  }
}
function remove(tag: string) {
  tags.value = tags.value.filter((t) => t !== tag)
}
function blur() {
  if (text.value.trim()) add()
  focused.value = false
  dismissed.value = false
  highlighted.value = ''
}
function updateSuggestions() {
  highlighted.value = ''
  dismissed.value = false
}
function choose(tag: string) {
  if (tags.value.length < 12 && !tags.value.includes(tag)) tags.value = [...tags.value, tag]
  text.value = ''
  highlighted.value = ''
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
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="expanded"
      :aria-controls="expanded ? listId : undefined"
      :aria-activedescendant="expanded && activeIndex >= 0 ? listId + '-' + activeIndex : undefined"
      :aria-label="label || '添加标签'"
      :placeholder="tags.length ? '' : placeholder || '添加标签，回车确认'"
      @keydown="key"
      @input="updateSuggestions"
      @focus="focused = true"
      @blur="blur"
    />
    <ul v-if="expanded" :id="listId" class="options" role="listbox" aria-label="候选标签">
      <li
        v-for="(option, index) in options"
        :id="listId + '-' + index"
        :key="option"
        role="option"
        :aria-selected="index === activeIndex"
        class="chip"
        @mousedown.prevent
        @click="choose(option)"
      >
        #{{ option }}
      </li>
    </ul>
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
.tag-input input {
  flex: 1;
  min-width: 6rem;
  border: 0;
  box-shadow: none;
  min-height: 28px;
  padding: 0.1rem 0.2rem;
  background: transparent;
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
  margin: 0;
  padding: 0.5rem;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  box-shadow: var(--shadow-2);
}
.options .chip {
  min-height: 26px;
  font-size: 0.8rem;
  cursor: pointer;
}
.options .chip[aria-selected='true'] {
  background: var(--pine-soft);
  color: var(--pine-ink);
}
</style>
