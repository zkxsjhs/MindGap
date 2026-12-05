<!-- 课件库筛选栏：文件名搜索、格式切换、排序方式与课程筛选。 -->
<script setup lang="ts">
import type { Course } from '../../shell/types/models'

defineProps<{ courses: Course[] }>()
const keyword = defineModel<string>('keyword', { required: true })
const kind = defineModel<string>('kind', { required: true })
const course = defineModel<string>('course', { required: true })
const sort = defineModel<'lastOpenedAt' | 'createdAt' | 'name'>('sort', { required: true })
</script>
<template>
  <div class="filters">
    <label class="field search">
      <span class="sr-only">搜索课件</span>
      <input v-model="keyword" type="search" placeholder="搜索文件名" />
    </label>
    <div class="seg" role="group" aria-label="格式">
      <button :aria-pressed="kind === ''" @click="kind = ''">全部</button>
      <button :aria-pressed="kind === 'pdf'" @click="kind = 'pdf'">PDF</button>
      <button :aria-pressed="kind === 'pptx'" @click="kind = 'pptx'">PPTX</button>
    </div>
    <label class="field sort">
      <span class="sr-only">排序</span>
      <select v-model="sort">
        <option value="lastOpenedAt">最近阅读</option>
        <option value="createdAt">最近导入</option>
        <option value="name">文件名</option>
      </select>
    </label>
  </div>
  <div v-if="courses.length" class="course-chips">
    <button class="chip" :aria-pressed="course === ''" @click="course = ''">全部课程</button>
    <button
      v-for="c in courses"
      :key="c.id"
      class="chip"
      :aria-pressed="course === c.id"
      @click="course = c.id"
    >
      <span class="dot" :style="{ background: c.color }" />
      {{ c.name }}
    </button>
    <button class="chip" :aria-pressed="course === 'none'" @click="course = 'none'">
      未关联课程
    </button>
  </div>
</template>
<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin-bottom: 0.65rem;
}
.filters .search {
  flex: 1 1 14rem;
  max-width: 26rem;
}
.filters .sort select {
  width: auto;
}
.course-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 1rem;
}
</style>
