<!-- 安全渲染笔记 Markdown；课件页引用和代码引用渲染成可点击的小标签。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { renderNote } from '../../core/markdown/references'
import { useFilesStore } from '../../../courseware/stores/files'
import { useSnippetsStore } from '../../stores/snippets'

const props = defineProps<{ content: string }>()
const files = useFilesStore()
const library = useSnippetsStore()
const html = computed(() => renderNote(props.content, files.files, library.snippets))
</script>
<template>
  <article v-if="content.trim()" class="prose" v-html="html"></article>
  <p v-else class="muted small">还没有内容。</p>
</template>
