<!-- 选择用户：每个人有自己的书桌，课程、笔记、课件和 AI 连接分开保存。第一次打开时直接新建用户。
     这是一个独立的小应用（见 main.ts），选好用户后整页重新载入，再挂载完整的 MindGap。 -->
<script setup lang="ts">
import { ref } from 'vue'
import { listUsers } from '../services/users'
import { applyTheme } from '../services/theme'
import { useSpotlight } from '../composables/useSpotlight'
import UserPicker from '../components/user/UserPicker.vue'
import UserCreateForm from '../components/user/UserCreateForm.vue'

applyTheme('system')
useSpotlight()

const first = listUsers().length === 0
const mode = ref<'pick' | 'create'>(first ? 'create' : 'pick')
const logo = import.meta.env.BASE_URL + 'icon.svg'
</script>

<template>
  <div class="gate" data-section="today">
    <div class="desk" aria-hidden="true"><div class="aurora" /></div>
    <main class="gate-main">
      <header class="gate-brand">
        <img :src="logo" alt="" width="40" height="40" />
        <span>
          <b>MindGap</b>
          <small>学习书桌</small>
        </span>
      </header>

      <section class="gate-card glass" aria-labelledby="gate-title">
        <UserPicker v-if="mode === 'pick'" @create="mode = 'create'" @empty="mode = 'create'" />
        <UserCreateForm v-else :first="first" @back="mode = 'pick'" />
      </section>

      <p class="gate-foot">数据只保存在这台电脑的浏览器里，换电脑可用「设置 → 数据与备份」导出。</p>
    </main>
  </div>
</template>

<style scoped>
.gate {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 2rem 1rem 3rem;
}
.gate-main {
  width: min(100%, 44rem);
  display: grid;
  gap: 1.25rem;
  justify-items: center;
}
.gate-brand {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  animation: rise 0.5s var(--ease) both;
}
.gate-brand span {
  display: grid;
  line-height: 1.1;
}
.gate-brand b {
  font-size: 1.35rem;
  letter-spacing: -0.01em;
}
.gate-brand small {
  color: var(--muted);
  font-size: 0.78rem;
  letter-spacing: 0.08em;
}
.gate-card {
  width: 100%;
  padding: clamp(1.4rem, 4vw, 2.4rem);
  border-radius: var(--r-xl);
  animation: rise 0.55s 0.06s var(--ease) both;
}
.gate-card :deep(h1) {
  margin: 0;
  font-size: clamp(1.6rem, 4vw, 2.2rem);
  letter-spacing: -0.01em;
}
.gate-card :deep(.lead) {
  margin: 0.4rem 0 0;
  color: var(--muted);
}
.gate-foot {
  margin: 0;
  color: var(--muted);
  font-size: 0.82rem;
  text-align: center;
  animation: rise 0.6s 0.12s var(--ease) both;
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gate-brand,
  .gate-card,
  .gate-foot {
    animation: none;
  }
}
</style>
