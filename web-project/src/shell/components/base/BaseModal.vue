<!-- 原生 dialog 提供焦点约束和 Esc 关闭，关闭后焦点回到触发按钮。窄屏时从底部弹出。 -->
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import StudyIcon from './StudyIcon.vue'
const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    size?: 'sm' | 'md' | 'lg'
    dismissible?: boolean
  }>(),
  { size: 'md', description: '', dismissible: true },
)
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
let previous: HTMLElement | null = null
let pressedOnBackdrop = false
function close() {
  if (props.dismissible) emit('close')
}
// 只有在遮罩上按下并松开才关闭，避免在输入框里拖选文字时误关
function pointerDown(event: PointerEvent) {
  pressedOnBackdrop = event.target === dialog.value
}
function click(event: MouseEvent) {
  if (pressedOnBackdrop && event.target === dialog.value) close()
  pressedOnBackdrop = false
}
onMounted(() => {
  previous = document.activeElement as HTMLElement
  dialog.value?.showModal()
})
onBeforeUnmount(() => {
  dialog.value?.close()
  previous?.focus?.()
})
</script>
<template>
  <dialog
    ref="dialog"
    :class="'modal ' + size"
    :aria-label="title"
    @cancel.prevent="close"
    @pointerdown="pointerDown"
    @click="click"
  >
    <div class="modal-body">
      <header class="modal-head">
        <div>
          <h2>{{ title }}</h2>
          <p v-if="description" class="desc">{{ description }}</p>
        </div>
        <button v-if="dismissible" class="btn ghost icon sm" aria-label="关闭" @click="close">
          <StudyIcon name="close" :size="18" />
        </button>
      </header>
      <div class="modal-content">
        <slot />
      </div>
      <footer v-if="$slots.footer" class="modal-foot">
        <slot name="footer" />
      </footer>
    </div>
  </dialog>
</template>
<style scoped>
.modal {
  padding: 0;
  border: 1px solid var(--line);
  border-radius: var(--r-xl);
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--sheet-edge), var(--shadow-3);
  width: min(36rem, calc(100% - 2rem));
  max-height: min(88dvh, 52rem);
  overflow: hidden;
}
.modal.sm {
  width: min(26rem, calc(100% - 2rem));
}
.modal.lg {
  width: min(52rem, calc(100% - 2rem));
}
.modal[open] {
  animation: pop 0.26s var(--ease-spring);
}
.modal::backdrop {
  background: var(--scrim);
  backdrop-filter: blur(6px);
}
.modal-body {
  display: flex;
  flex-direction: column;
  max-height: inherit;
}
.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.2rem 1.35rem 0.9rem;
}
.modal-head h2 {
  font-size: 1.12rem;
}
.desc {
  margin-top: 0.25rem;
  color: var(--muted);
  font-size: 0.88rem;
}
.modal-content {
  padding: 0.2rem 1.35rem 1.35rem;
  overflow: auto;
  overscroll-behavior: contain;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.85rem 1.35rem;
  border-top: 1px solid var(--line);
  background: var(--surface-2);
}
@keyframes pop {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
}
@media (max-width: 639px) {
  .modal,
  .modal.sm,
  .modal.lg {
    width: 100%;
    max-width: 100%;
    margin: auto 0 0;
    border-radius: var(--r-xl) var(--r-xl) 0 0;
    max-height: 92dvh;
  }
  .modal[open] {
    animation: rise 0.22s var(--ease);
  }
  .modal-content {
    padding-bottom: max(1.35rem, env(safe-area-inset-bottom));
  }
}
@keyframes rise {
  from {
    transform: translateY(40px);
    opacity: 0.4;
  }
}
</style>
