<!-- AI 操作菜单：统一按钮和菜单项样式，选中后由调用方执行任务。 -->
<script setup lang="ts" generic="Id extends string">
import PopMenu from './PopMenu.vue'
import StudyIcon from './StudyIcon.vue'

defineProps<{
  label: string
  items: readonly { id: Id; label: string; description?: string; disabled?: boolean }[]
  disabled?: boolean
}>()
const emit = defineEmits<{ select: [id: Id] }>()
</script>
<template>
  <PopMenu width="16.5rem">
    <template #trigger="{ toggle, open }">
      <button
        type="button"
        class="btn sm ai-btn"
        :disabled="disabled || !items.length"
        aria-haspopup="menu"
        :aria-expanded="open"
        @click="toggle"
      >
        <StudyIcon name="ai" :size="15" />
        {{ label }}
      </button>
    </template>
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      role="menuitem"
      :disabled="item.disabled"
      @click="emit('select', item.id)"
    >
      <StudyIcon name="wand" :size="15" />
      <span class="item-text">
        <b>{{ item.label }}</b>
        <small v-if="item.description">{{ item.description }}</small>
      </span>
    </button>
  </PopMenu>
</template>
<style scoped>
.ai-btn {
  color: var(--pine-ink);
  border-color: color-mix(in srgb, var(--pine) 30%, transparent);
  background: var(--pine-soft);
}
</style>
