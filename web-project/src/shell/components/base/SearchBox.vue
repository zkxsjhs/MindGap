<!-- 列表搜索框：用 v-model 绑定关键词，清空后把焦点留在输入框。 -->
<script setup lang="ts">
import { ref } from 'vue'
import StudyIcon from './StudyIcon.vue'

defineProps<{ label: string; placeholder?: string }>()
const keyword = defineModel<string>({ required: true })
const input = ref<HTMLInputElement>()

function clear() {
  keyword.value = ''
  input.value?.focus()
}
</script>
<template>
  <div class="search-box">
    <StudyIcon class="search-icon" name="search" :size="15" aria-hidden="true" />
    <input
      ref="input"
      v-model="keyword"
      type="search"
      :aria-label="label"
      :placeholder="placeholder"
    />
    <button
      v-if="keyword"
      type="button"
      class="btn ghost icon sm clear-search"
      aria-label="清除搜索"
      @click="clear"
    >
      <StudyIcon name="close" :size="14" />
    </button>
  </div>
</template>
<style scoped>
.search-box {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
}
.search-icon {
  position: absolute;
  left: 0.65rem;
  color: var(--muted);
  pointer-events: none;
}
.search-box input {
  min-height: 36px;
  padding-inline: 2rem 2.35rem;
  background: var(--surface-2);
}
.search-box input::-webkit-search-cancel-button {
  display: none;
}
.clear-search {
  position: absolute;
  right: 0.2rem;
  width: 30px;
  min-height: 30px;
}
</style>
