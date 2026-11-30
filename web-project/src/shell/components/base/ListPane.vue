<!-- 列表栏骨架：统一标题、条数、搜索筛选、列表内容和分页的布局。 -->
<script setup lang="ts">
import ListPager from './ListPager.vue'

defineProps<{
  title: string
  label: string
  count: number
  unit?: string
  emptyHint?: string
  pagination?: { page: number; pageCount: number; total: number }
}>()
const emit = defineEmits<{ pageChange: [page: number] }>()
</script>
<template>
  <aside class="list-pane card" :aria-label="label">
    <header class="list-head">
      <div>
        <h1>{{ title }}</h1>
        <p v-if="count || emptyHint" class="list-count muted small">
          {{ count ? '共 ' + count + ' ' + (unit || '条') : emptyHint }}
        </p>
      </div>
      <slot name="actions" />
    </header>
    <div v-if="$slots.search" class="search-row"><slot name="search" /></div>
    <slot name="filters" />
    <slot />
    <ListPager
      v-if="pagination && pagination.pageCount > 1"
      v-bind="pagination"
      :unit="unit"
      class="list-pager"
      @change="emit('pageChange', $event)"
    />
  </aside>
</template>
<style scoped>
.list-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.list-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 1rem 1rem 0.6rem;
}
.list-head h1 {
  font-size: 1.3rem;
}
.list-count {
  margin-top: 0.15rem;
}
.search-row {
  display: flex;
  gap: 0.35rem;
  padding: 0 1rem 0.6rem;
}
.list-pager {
  flex-wrap: wrap;
  padding-inline: 1rem;
}
</style>
