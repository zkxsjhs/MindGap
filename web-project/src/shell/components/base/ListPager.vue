<!-- 列表分页：只发出目标页码，当前页以 queryList 计算出的有效页为准。 -->
<script setup lang="ts">
import { computed } from 'vue'
import StudyIcon from './StudyIcon.vue'
const props = defineProps<{ page: number; pageCount: number; total: number; unit?: string }>()
const emit = defineEmits<{ change: [page: number] }>()
// 页数多时只显示首尾和当前页附近的页码
const pages = computed(() => {
  const set = new Set([1, props.pageCount, props.page - 1, props.page, props.page + 1])
  return [...set].filter((n) => n >= 1 && n <= props.pageCount).sort((a, b) => a - b)
})
</script>
<template>
  <nav v-if="total > 0" class="pager" aria-label="分页">
    <span>共 {{ total }} {{ unit || '条' }}</span>
    <div v-if="pageCount > 1" class="toolbar">
      <button
        class="btn sm icon"
        :disabled="page <= 1"
        aria-label="上一页"
        @click="emit('change', page - 1)"
      >
        <StudyIcon name="chevron-left" :size="16" />
      </button>
      <template v-for="(n, i) in pages" :key="n">
        <span v-if="i > 0 && n - pages[i - 1] > 1" class="gap">…</span>
        <button
          class="btn sm num-btn"
          :class="{ current: n === page }"
          :aria-current="n === page ? 'page' : undefined"
          @click="emit('change', n)"
        >
          {{ n }}
        </button>
      </template>
      <button
        class="btn sm icon"
        :disabled="page >= pageCount"
        aria-label="下一页"
        @click="emit('change', page + 1)"
      >
        <StudyIcon name="chevron-right" :size="16" />
      </button>
    </div>
  </nav>
</template>
<style scoped>
.num-btn {
  min-width: 32px;
  padding: 0 0.4rem;
  font-family: var(--font-num);
}
.num-btn.current {
  background: var(--pine-soft);
  border-color: transparent;
  color: var(--pine-ink);
}
.gap {
  color: var(--muted);
}
</style>
