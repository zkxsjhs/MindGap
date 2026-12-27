<!-- 阅读搜索条：在整份课件中查找文字，显示“已搜索 N / 总页数”，可取消；展示命中页并支持上一处 / 下一处与直接跳转。 -->
<script setup lang="ts">
import StudyIcon from '../../shell/components/base/StudyIcon.vue'

const keyword = defineModel<string>('keyword', { required: true })
defineProps<{
  hits: number[]
  searched: boolean
  searching: boolean
  progress: { searched: number; total: number }
  page: number
}>()
const emit = defineEmits<{
  find: []
  cancel: []
  go: [page: number]
  jump: [step: number]
  close: []
}>()
</script>
<template>
  <div class="search-bar">
    <form class="row" @submit.prevent="emit('find')">
      <label class="sr-only" for="reader-search">搜索课件文字</label>
      <input
        id="reader-search"
        v-model="keyword"
        type="search"
        placeholder="搜索整份课件中的文字"
      />
      <button v-if="searching" class="btn sm" type="button" @click="emit('cancel')">取消</button>
      <button v-else class="btn sm" :disabled="!keyword.trim()">查找</button>
    </form>
    <span v-if="searching" class="small muted" role="status">
      已搜索 {{ progress.searched }} / {{ progress.total }} 页
    </span>
    <template v-else-if="hits.length">
      <span class="small">在 {{ hits.length }} 页找到：</span>
      <div class="hits">
        <button
          v-for="n in hits.slice(0, 30)"
          :key="n"
          class="chip num"
          :aria-pressed="n === page"
          @click="emit('go', n)"
        >
          {{ n }}
        </button>
      </div>
      <button class="btn ghost sm" @click="emit('jump', -1)">上一处</button>
      <button class="btn ghost sm" @click="emit('jump', 1)">下一处</button>
    </template>
    <span v-else-if="searched" class="small muted">没有找到「{{ keyword }}」</span>
    <button class="btn ghost icon sm close" aria-label="关闭搜索" @click="emit('close')">
      <StudyIcon name="close" :size="16" />
    </button>
  </div>
</template>
<style scoped>
.search-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--line);
  background: var(--surface-2);
}
/* 覆盖 base.css 的全局输入框尺寸（那里用 :where() 降低了优先级），scoped 选择器直接生效 */
.search-bar form input {
  width: 16rem;
  min-height: 34px;
}
.hits {
  display: flex;
  gap: 0.3rem;
  flex-wrap: wrap;
  max-width: 40rem;
}
.hits .chip {
  min-height: 26px;
  padding: 0 0.55rem;
}
.close {
  margin-left: auto;
}
@media (max-width: 639px) {
  .search-bar {
    position: relative;
    gap: 0.35rem;
    padding: 0.4rem 0.55rem;
    overflow-wrap: anywhere;
    flex-shrink: 0;
    max-height: 32dvh;
    overflow: auto;
  }
  .search-bar form {
    flex: 1 0 100%;
    padding-right: 2.4rem;
  }
  .search-bar form input {
    width: 0;
    min-width: 0;
    flex: 1;
  }
  .hits {
    flex: 1;
    min-width: 3rem;
    overflow-x: auto;
    flex-wrap: nowrap;
  }
  .hits button {
    flex-shrink: 0;
  }
  .close {
    position: absolute;
    top: 0.45rem;
    right: 0.55rem;
  }
}
</style>
