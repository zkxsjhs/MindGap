<!-- 用户头像：名字的第一个字放在用户颜色的圆形贴纸上。 -->
<script setup lang="ts">
import { computed } from 'vue'
const props = withDefaults(defineProps<{ name: string; tone?: string; size?: number }>(), {
  tone: 'today',
  size: 32,
})
const initial = computed(() => Array.from(props.name.trim())[0] ?? '?')
</script>
<template>
  <span
    class="avatar"
    :data-tone="tone"
    :style="{ width: size + 'px', height: size + 'px', fontSize: size * 0.46 + 'px' }"
    aria-hidden="true"
  >
    {{ initial }}
  </span>
</template>
<style scoped>
.avatar {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 50%;
  font-weight: 700;
  line-height: 1;
  color: var(--on-tone);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--tone) 68%, white),
    var(--tone) 55%,
    color-mix(in srgb, var(--tone) 84%, black)
  );
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, white 45%, transparent),
    0 6px 14px -6px color-mix(in srgb, var(--tone) 80%, transparent);
  user-select: none;
}
</style>
