<!-- 提示条：屏幕下方居中，最多 3 条；带「撤销」等操作按钮。读屏器通过 aria-live 播报。 -->
<script setup lang="ts">
import { toasts, dismiss, type ToastItem } from '../../services/toast'
import StudyIcon from './StudyIcon.vue'
const icons: Record<string, string> = { success: 'check', warning: 'alert', error: 'alert', info: 'info' }
function act(item: ToastItem) {
  item.action?.run()
  dismiss(item.id)
}
</script>
<template>
  <div class="toast-host" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="item in toasts" :key="item.id" class="toast" :class="item.tone">
        <StudyIcon :name="icons[item.tone]" :size="17" />
        <span class="msg">{{ item.message }}</span>
        <button v-if="item.action" class="act" @click="act(item)">{{ item.action.label }}</button>
        <button class="x" aria-label="关闭提示" @click="dismiss(item.id)">
          <StudyIcon name="close" :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
<style scoped>
.toast-host {
  position: fixed;
  z-index: 60;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  display: grid;
  gap: 0.5rem;
  width: max-content;
  max-width: min(32rem, calc(100vw - 1.5rem));
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.65rem 0.6rem 0.9rem;
  border-radius: var(--r-md);
  background: var(--ink);
  color: var(--bg);
  box-shadow: var(--shadow-2);
  font-size: 0.9rem;
}
.toast.success svg {
  color: var(--success);
}
.toast.warning svg,
.toast.error svg {
  color: var(--marker);
}
:root[data-theme='dark'] .toast.success svg {
  color: #1d7a4a;
}
.msg {
  flex: 1;
  min-width: 0;
}
.act {
  border: 0;
  background: transparent;
  color: var(--marker);
  font-weight: 700;
  padding: 0.2rem 0.4rem;
}
:root[data-theme='dark'] .act {
  color: #7a5c00;
}
.x {
  border: 0;
  background: transparent;
  color: inherit;
  opacity: 0.6;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
}
.x:hover {
  opacity: 1;
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s var(--ease);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
@media (max-width: 639px) {
  .toast-host {
    bottom: calc(84px + env(safe-area-inset-bottom));
  }
}
</style>
