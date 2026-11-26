<!-- 番茄钟圆环：专注时荧光黄，休息时松绿，暂停时灰色。中间放时间和说明。 -->
<script setup lang="ts">
import { computed } from 'vue'
const props = withDefaults(
  defineProps<{ progress: number; size?: number; width?: number; tone?: string }>(),
  {
    size: 240,
    width: 10,
    tone: 'focus',
  },
)
const r = computed(() => (props.size - props.width) / 2)
const length = computed(() => 2 * Math.PI * r.value)
const offset = computed(() => length.value * (1 - Math.min(1, Math.max(0, props.progress))))
</script>
<template>
  <div class="ring" :class="tone" :style="{ width: size + 'px', height: size + 'px' }">
    <svg :width="size" :height="size" :viewBox="'0 0 ' + size + ' ' + size" aria-hidden="true">
      <circle
        class="track"
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        :stroke-width="width"
        fill="none"
      />
      <circle
        class="bar"
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        :stroke-width="width"
        fill="none"
        stroke-linecap="round"
        :stroke-dasharray="length"
        :stroke-dashoffset="offset"
        :transform="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'"
      />
    </svg>
    <div class="inner"><slot /></div>
  </div>
</template>
<style scoped>
.ring {
  position: relative;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  max-width: 100%;
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.track {
  stroke: var(--surface-3);
}
.bar {
  stroke: var(--marker);
  transition:
    stroke-dashoffset 0.5s linear,
    stroke 0.3s;
}
.break .bar {
  stroke: var(--pine);
}
.paused .bar {
  stroke: var(--line-strong);
}
.idle .bar {
  stroke: transparent;
}
.inner {
  position: relative;
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 0.1rem;
}
</style>
