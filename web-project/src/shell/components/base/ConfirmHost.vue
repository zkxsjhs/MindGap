<!-- 全局确认框：由 services/confirm 的 confirmDialog() 打开。 -->
<script setup lang="ts">
import { pendingConfirm, settleConfirm } from '../../services/confirm'
import BaseModal from './BaseModal.vue'
</script>
<template>
  <BaseModal
    v-if="pendingConfirm"
    :title="pendingConfirm.title"
    size="sm"
    @close="settleConfirm(false)"
  >
    <p v-if="pendingConfirm.message" class="message">{{ pendingConfirm.message }}</p>
    <template #footer>
      <button class="btn" @click="settleConfirm(false)">
        {{ pendingConfirm.cancelText || '取消' }}
      </button>
      <button
        class="btn"
        :class="pendingConfirm.danger ? 'solid-danger' : 'primary'"
        autofocus
        @click="settleConfirm(true)"
      >
        {{ pendingConfirm.confirmText || '确定' }}
      </button>
    </template>
  </BaseModal>
</template>
<style scoped>
.message {
  color: var(--ink-2);
  white-space: pre-line;
}
</style>
