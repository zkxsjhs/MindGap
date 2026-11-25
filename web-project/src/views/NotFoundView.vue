<!-- 地址不存在时给出明确的去处，而不是静默跳回首页。 -->
<script setup lang="ts">
import StudyIcon from '../components/base/StudyIcon.vue'
</script>
<template>
  <main class="page">
    <div class="empty">
      <span class="empty-icon"><StudyIcon name="search" :size="24" /></span>
      <h2>这个页面不存在</h2>
      <p>链接可能已经失效，或者对应的内容被删除了。</p>
      <div class="toolbar">
        <RouterLink class="btn primary" to="/">回到今日</RouterLink>
      </div>
    </div>
  </main>
</template>
