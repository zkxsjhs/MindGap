<!-- 本机书桌入口：首次使用时设置头像，之后可在不同用户间切换。 -->
<script setup lang="ts">
import { ref } from 'vue'
import { listUsers } from '../services/users'
import { applyTheme } from '../services/theme'
import { useSpotlight } from '../composables/useSpotlight'
import ToastHost from '../components/base/ToastHost.vue'
import StudyIcon from '../components/base/StudyIcon.vue'
import UserPicker from '../components/user/UserPicker.vue'
import UserCreateForm from '../components/user/UserCreateForm.vue'

applyTheme('system')
useSpotlight()

const first = ref(listUsers().length === 0)
function startOver() {
  first.value = true
  mode.value = 'create'
}
const mode = ref<'pick' | 'create'>(first.value ? 'create' : 'pick')
const logo = import.meta.env.BASE_URL + 'icon.svg'
</script>

<template>
  <div class="gate" data-section="today">
    <div class="desk" aria-hidden="true"><div class="aurora" /></div>
    <main class="gate-main" :class="{ compact: mode === 'create' }">
      <header class="gate-brand">
        <img :src="logo" alt="" width="40" height="40" />
        <span>
          <b>MindGap</b>
          <small>学习书桌</small>
        </span>
      </header>

      <section class="gate-card glass" aria-labelledby="gate-title">
        <div class="index-tabs" aria-hidden="true">
          <i data-tone="schedule"><StudyIcon name="schedule" :size="19" /></i>
          <i data-tone="focus"><StudyIcon name="focus" :size="19" /></i>
          <i data-tone="library"><StudyIcon name="library" :size="19" /></i>
          <i data-tone="notes"><StudyIcon name="notes" :size="19" /></i>
          <i data-tone="snippets"><StudyIcon name="snippets" :size="19" /></i>
        </div>
        <UserPicker v-if="mode === 'pick'" @create="mode = 'create'" @empty="startOver" />
        <UserCreateForm v-else :first="first" @back="mode = 'pick'" />
      </section>

      <p class="gate-foot">
        <StudyIcon name="database" :size="14" />
        数据保存在本机，可在设置中导出备份
      </p>
    </main>
    <ToastHost />
  </div>
</template>

<style scoped>
.gate {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  grid-template-columns: minmax(0, 1fr);
  padding: max(1.5rem, env(safe-area-inset-top)) 1rem max(2rem, env(safe-area-inset-bottom));
}
.gate-main {
  width: min(100%, 44rem);
  grid-template-columns: minmax(0, 1fr);
  display: grid;
  gap: 1.25rem;
  justify-items: center;
}
.gate-main.compact {
  max-width: 31rem;
}
.gate-brand {
  display: flex;
  justify-self: start;
  margin: 0 0 1.4rem 0.35rem;
  align-items: center;
  gap: 0.7rem;
  animation: rise 0.5s var(--ease) both;
}
.gate-brand img {
  border-radius: 12px;
  box-shadow: 0 10px 20px -10px var(--pine);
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
  position: relative;
  padding: clamp(1.15rem, 5vw, 2rem);
  background: linear-gradient(150deg, var(--glass-strong), var(--glass));
  box-shadow: var(--sheet-edge), var(--shadow-lift);
  border-radius: var(--r-xl);
  animation: rise 0.55s 0.06s var(--ease) both;
}
.index-tabs {
  position: absolute;
  top: -2.05rem;
  right: 1.55rem;
  display: flex;
  align-items: flex-end;
  gap: 4px;
}
.index-tabs i {
  display: grid;
  width: 2.2rem;
  height: 2.05rem;
  place-items: center;
  padding-top: 3px;
  border-radius: 0.7rem 0.7rem 0 0;
  color: var(--on-tone);
  background: linear-gradient(160deg, color-mix(in srgb, var(--tone) 74%, white), var(--tone) 68%);
  box-shadow:
    inset 0 -2px 4px #0002,
    0 -3px 9px -2px color-mix(in srgb, var(--tone) 16%, transparent);
  transform-origin: bottom;
  animation: tab-in 0.42s var(--ease-spring) both;
}
.index-tabs i:nth-child(2) {
  animation-delay: 55ms;
}
.index-tabs i:nth-child(3) {
  animation-delay: 110ms;
}
.index-tabs i:nth-child(4) {
  animation-delay: 165ms;
}
.index-tabs i:nth-child(5) {
  animation-delay: 220ms;
}
@keyframes tab-in {
  from {
    opacity: 0;
    transform: scaleY(0.3);
  }
}
.gate-card :deep(h1) {
  margin: 0;
  font-size: clamp(1.25rem, 5.5vw, 1.85rem);
  letter-spacing: -0.01em;
}
.gate-card :deep(.lead) {
  margin: 0.35rem 0 0;
  font-size: 0.88rem;
  color: var(--muted);
}
.gate-foot {
  display: flex;
  align-items: center;
  gap: 0.35rem;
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
