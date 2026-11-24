<!-- 渲染安全 Markdown，点击引用可跳至原课件页或代码详情。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { renderNote } from '../../core/markdown/references'
import { useFilesStore } from '../../stores/files'
import { useSnippetsStore } from '../../stores/snippets'

const props = defineProps<{ content: string }>()
const files = useFilesStore()
const library = useSnippetsStore()
const html = computed(() => renderNote(props.content, files.files, library.snippets))
</script>
<template><article class="markdown" v-html="html"></article></template>
<style scoped>
.markdown {
  overflow-wrap: anywhere;
  line-height: 1.75;
}
.markdown :deep(pre) {
  background: #eef2ea;
  padding: 0.8rem;
  white-space: pre-wrap;
  border-radius: 8px;
}
.markdown :deep(.ref-chip) {
  display: inline-flex;
  padding: 0 0.5rem;
  color: #285a46;
  background: #e4ede3;
  border-radius: 6px;
  text-decoration: underline;
}
.markdown :deep(.ref-missing) {
  color: #5c605c;
  background: #ecece7;
  text-decoration: none;
}
.markdown :deep(img) {
  max-width: 100%;
}
</style>
