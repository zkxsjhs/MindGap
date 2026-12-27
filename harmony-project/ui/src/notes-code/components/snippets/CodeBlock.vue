<!-- 只读代码块：行号 + 高亮；可切换自动换行（换行时隐藏行号，避免对不齐）。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { highlight, escapeHtml } from '../../services/highlight'

const props = withDefaults(
  defineProps<{ code: string; language: string; wrap?: boolean; numbers?: boolean }>(),
  {
    wrap: false,
    numbers: true,
  },
)
const html = computed(() => highlight(props.code, props.language) ?? escapeHtml(props.code))
const lines = computed(() => props.code.replace(/\n$/, '').split('\n').length)
const showNumbers = computed(() => props.numbers && !props.wrap)
</script>
<template>
  <div class="code-block" :class="{ wrap }">
    <div v-if="showNumbers" class="nums" aria-hidden="true">
      <span v-for="n in lines" :key="n">{{ n }}</span>
    </div>
    <pre><code v-html="html"></code></pre>
  </div>
</template>
<style scoped>
.code-block {
  display: grid;
  grid-template-columns: auto 1fr;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface-2);
  overflow: auto;
  max-height: 70vh;
  font-family: var(--font-code);
  font-size: 0.88rem;
  line-height: 1.65;
}
.code-block:not(:has(.nums)) {
  grid-template-columns: 1fr;
}
.code-block.wrap {
  grid-template-columns: minmax(0, 1fr);
}
.nums {
  position: sticky;
  left: 0;
  display: flex;
  flex-direction: column;
  padding: 0.85rem 0.6rem 0.85rem 0.8rem;
  text-align: right;
  color: var(--muted);
  opacity: 0.7;
  background: var(--surface-2);
  border-right: 1px solid var(--line);
  user-select: none;
  min-width: 2.8rem;
  font-variant-numeric: tabular-nums;
}
pre {
  margin: 0;
  padding: 0.85rem 1rem;
  white-space: pre;
  tab-size: 4;
}
.wrap pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
code {
  font: inherit;
}
</style>
