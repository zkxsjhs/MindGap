<!-- 列表分页只发送目标页，当前页始终以 queryList 的有效页码为准。 -->
<script setup lang="ts">
defineProps<{ page: number; pageCount: number; total: number }>()
const emit = defineEmits<{ change: [page: number] }>()
</script>
<template>
  <nav v-if="total > 0" class="pager" aria-label="结果分页">
    <span>共 {{ total }} 条 · {{ page }} / {{ pageCount }}</span>
    <button class="btn" :disabled="page <= 1" @click="emit('change', page - 1)">上一页</button>
    <button class="btn" :disabled="page >= pageCount" @click="emit('change', page + 1)">
      下一页
    </button>
  </nav>
</template>
<style scoped>
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin: 1rem 0;
  color: #55645b;
  font-size: 0.85rem;
}
</style>
