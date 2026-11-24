<!-- 按需注册四种语言，高亮器处理转义后再用 DOMPurify 过滤。 -->
<script setup lang="ts">
import { computed } from 'vue'
import hljs from 'highlight.js/lib/core'
import cpp from 'highlight.js/lib/languages/cpp'
import python from 'highlight.js/lib/languages/python'
import javascript from 'highlight.js/lib/languages/javascript'
import java from 'highlight.js/lib/languages/java'
import DOMPurify from 'dompurify'
const languages = { cpp, python, javascript, java }
for (const [name, definition] of Object.entries(languages)) hljs.registerLanguage(name, definition)
const props = defineProps<{ code: string; language: string }>()
const html = computed(() => {
  const language = props.language.toLowerCase().replace('c++', 'cpp')
  if (!hljs.getLanguage(language)) return null
  return DOMPurify.sanitize(hljs.highlight(props.code, { language }).value)
})
</script>
<template>
  <pre><code v-if="html !== null" v-html="html"></code><code v-else>{{ code }}</code></pre>
</template>
<style scoped>
pre {
  margin: 0.8rem 0;
  padding: 1rem;
  background: #20362d;
  color: #f0f6eb;
  overflow: auto;
  max-height: 30rem;
  border-radius: 10px;
  font-size: 0.88rem;
  tab-size: 2;
  line-height: 1.6;
}
pre :deep(.hljs-keyword),
pre :deep(.hljs-literal) {
  color: #f7cd99;
}
pre :deep(.hljs-string),
pre :deep(.hljs-title) {
  color: #b9deb5;
}
pre :deep(.hljs-comment) {
  color: #afbbb0;
}
</style>
