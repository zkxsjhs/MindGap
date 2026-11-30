<!-- 番茄钟圆环：像考场计时器的表盘，外圈刻度，进度条专注时荧光黄、休息时松绿、暂停时灰色。中间放时间和说明。 -->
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
// 60 格刻度，每 5 格一根长刻度
const ticks = computed(() => {
  const c = props.size / 2
  const outer = r.value - props.width / 2 - Math.max(3, props.size * 0.025)
  return Array.from({ length: 60 }, (_, i) => {
    const len = i % 5 === 0 ? Math.max(5, props.size * 0.045) : Math.max(2.5, props.size * 0.02)
    const a = (i / 60) * Math.PI * 2
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    return {
      major: i % 5 === 0,
      x1: c + sin * outer,
      y1: c - cos * outer,
      x2: c + sin * (outer - len),
      y2: c - cos * (outer - len),
    }
  })
})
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
      <g class="ticks">
        <line
          v-for="(t, i) in ticks"
          :key="i"
          :class="{ major: t.major }"
          :x1="t.x1"
          :y1="t.y1"
          :x2="t.x2"
          :y2="t.y2"
        />
      </g>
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
.ring::before {
  content: '';
  position: absolute;
  inset: 17%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 30%, var(--surface), var(--surface-2) 70%);
  box-shadow:
    var(--sheet-edge),
    inset 0 -6px 14px -10px color-mix(in srgb, var(--ink) 20%, transparent);
}
.track {
  stroke: var(--surface-3);
}
.ticks line {
  stroke: var(--line-strong);
  stroke-width: 1;
  stroke-linecap: round;
}
.ticks line.major {
  stroke: var(--muted);
  stroke-width: 1.6;
}
.bar {
  stroke: var(--marker);
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--marker) 70%, transparent));
  transition:
    stroke-dashoffset 0.5s linear,
    stroke 0.3s;
}
.break .bar {
  stroke: var(--pine);
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--pine) 60%, transparent));
}
.paused .bar {
  stroke: var(--line-strong);
  filter: none;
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
