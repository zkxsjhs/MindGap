<!-- 代码输入框：透明文本框叠在高亮层上面，带行号；Tab 缩进、Shift+Tab 反缩进、回车保持缩进。
     按 Esc 之后再按 Tab 可以离开输入框（键盘用户不会被困住）。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { highlight, escapeHtml } from '../../services/highlight'
import { useTextEdit } from '../../composables/useTextEdit'

const props = defineProps<{ language: string; label?: string; invalid?: boolean }>()
const emit = defineEmits<{ submit: [] }>()
const code = defineModel<string>({ required: true })
const area = ref<HTMLTextAreaElement>()
const layer = ref<HTMLElement>()
const gutter = ref<HTMLElement>()
const edit = useTextEdit(area, code)
const tabLeaves = ref(false)

const lines = computed(() => Math.max(1, code.value.split('\n').length))
// 末尾补一个空格，让最后的空行也有高度，和文本框对齐
const html = computed(
  () => (highlight(code.value, props.language) ?? escapeHtml(code.value)) + '\n ',
)
const unit = computed(() => (/^(python|go)$/i.test(props.language) ? '    ' : '  '))

function sync() {
  if (!area.value) return
  if (layer.value) {
    layer.value.scrollTop = area.value.scrollTop
    layer.value.scrollLeft = area.value.scrollLeft
  }
  if (gutter.value) gutter.value.scrollTop = area.value.scrollTop
}
function key(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    tabLeaves.value = true
    return
  }
  if (event.key === 'Tab' && !tabLeaves.value && !event.ctrlKey && !event.altKey) {
    event.preventDefault()
    edit.indent(event.shiftKey, unit.value)
  } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    emit('submit')
  } else if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    // 行尾是 { : ( [ 时多缩进一级
    const el = area.value
    const before = el ? code.value.slice(0, el.selectionStart) : ''
    edit.newline(false, /[{:([]\s*$/.test(before) ? unit.value : '')
  }
}
defineExpose({ focus: () => area.value?.focus() })
</script>
<template>
  <div class="code-editor" :class="{ invalid }">
    <div ref="gutter" class="gutter" aria-hidden="true">
      <span v-for="n in lines" :key="n">{{ n }}</span>
    </div>
    <div class="stack">
      <pre ref="layer" class="layer" aria-hidden="true"><code v-html="html"></code></pre>
      <textarea
        ref="area"
        v-model="code"
        class="input"
        wrap="off"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        :aria-label="label || '代码'"
        :aria-invalid="invalid || undefined"
        placeholder="在这里粘贴或输入代码"
        @scroll="sync"
        @keydown="key"
        @blur="tabLeaves = false"
        @focus="tabLeaves = false"
      ></textarea>
    </div>
  </div>
</template>
<style scoped>
.code-editor {
  --code-size: 0.88rem;
  --code-lh: 1.65;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  height: var(--editor-h, 20rem);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-md);
  background: var(--surface-2);
  overflow: hidden;
  font-family: var(--font-code);
  font-size: var(--code-size);
  line-height: var(--code-lh);
}
.code-editor:focus-within {
  border-color: var(--pine);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--pine) 18%, transparent);
}
.code-editor.invalid {
  border-color: var(--danger);
}
.gutter {
  display: flex;
  flex-direction: column;
  padding: 0.75rem 0.55rem 0.75rem 0.75rem;
  overflow: hidden;
  text-align: right;
  color: var(--muted);
  opacity: 0.7;
  user-select: none;
  border-right: 1px solid var(--line);
  min-width: 2.8rem;
  font-variant-numeric: tabular-nums;
}
.stack {
  position: relative;
  min-width: 0;
}
.layer,
.input {
  margin: 0;
  padding: 0.75rem 0.9rem;
  font: inherit;
  line-height: inherit;
  letter-spacing: 0;
  tab-size: 4;
  white-space: pre;
  word-wrap: normal;
}
.layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  color: var(--ink);
}
.layer code {
  font: inherit;
}
.input {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  resize: none;
  border: 0 !important;
  border-radius: 0;
  box-shadow: none !important;
  background: transparent !important;
  color: transparent;
  caret-color: var(--ink);
  overflow: auto;
}
.input::selection {
  background: color-mix(in srgb, var(--pine) 28%, transparent);
  color: transparent;
}
.input::placeholder {
  color: var(--muted);
}
</style>
