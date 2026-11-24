<!-- 原生 dialog 提供模态焦点约束和 Esc，关闭后回到触发按钮。 -->
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
let previous: HTMLElement | null = null
onMounted(() => {
  previous = document.activeElement as HTMLElement
  dialog.value?.showModal()
})
onBeforeUnmount(() => {
  dialog.value?.close()
  previous?.focus()
})
</script>
<template>
  <dialog ref="dialog" :aria-label="title" @cancel.prevent="emit('close')">
    <header class="modal-heading">
      <h2>{{ title }}</h2>
      <button class="icon-btn" aria-label="关闭窗口" @click="emit('close')">×</button>
    </header>
    <slot />
  </dialog>
</template>
<style scoped>
dialog {
  width: min(42rem, calc(100% - 1.5rem));
  max-height: 86dvh;
  overflow: auto;
  padding: 1.4rem;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: 0 18px 80px #12291e38;
}
dialog::backdrop {
  background: #102b256b;
}
.modal-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}
.modal-heading h2 {
  margin: 0;
}
</style>
