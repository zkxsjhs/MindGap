<!-- 缩略图栏：列出全部页面，滚动到可见区域时才逐张绘制，长课件也不会一次占用大量内存。 -->
<script setup lang="ts">
import { ref, watch, nextTick, onBeforeUnmount, onMounted } from 'vue'
import type { ReaderEngine } from '../reader-core/engine'

const props = defineProps<{ engine: ReaderEngine; page: number; count: number }>()
const emit = defineEmits<{ select: [page: number] }>()
const rail = ref<HTMLElement>()
const drawn = new Set<number>()
const queue: number[] = []
let busy = false
let observer: IntersectionObserver | undefined
let alive = true

async function pump() {
  if (busy) return
  busy = true
  try {
    while (queue.length && alive) {
      const page = queue.shift()!
      if (drawn.has(page)) continue
      const canvas = rail.value?.querySelector<HTMLCanvasElement>(
        'canvas[data-page="' + page + '"]',
      )
      if (!canvas) continue
      drawn.add(page)
      try {
        await props.engine.renderThumbnail(page, canvas)
      } catch {
        drawn.delete(page)
      }
    }
  } finally {
    busy = false
  }
}
function observe() {
  observer?.disconnect()
  drawn.clear()
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) queue.push(Number((entry.target as HTMLElement).dataset.page))
      void pump()
    },
    { root: rail.value, rootMargin: '200px 0px' },
  )
  rail.value?.querySelectorAll('canvas').forEach((c) => observer!.observe(c))
}
watch(
  () => props.page,
  (page) =>
    void nextTick(() =>
      rail.value
        ?.querySelector('[data-thumb="' + page + '"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }),
    ),
)
watch(
  () => [props.engine, props.count],
  () => void nextTick(observe),
)
onMounted(() => {
  observe()
  rail.value
    ?.querySelector('[data-thumb="' + props.page + '"]')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
})
onBeforeUnmount(() => {
  alive = false
  observer?.disconnect()
})
</script>
<template>
  <nav ref="rail" class="rail" aria-label="页面缩略图">
    <button
      v-for="n in count"
      :key="n"
      type="button"
      :data-thumb="n"
      :aria-current="n === page ? 'page' : undefined"
      :aria-label="'第 ' + n + ' 页'"
      @click="emit('select', n)"
    >
      <canvas :data-page="n" width="112" height="63"></canvas>
      <span class="num">{{ n }}</span>
    </button>
  </nav>
</template>
<style scoped>
.rail {
  display: grid;
  align-content: start;
  gap: 0.7rem;
  padding: 0.85rem 0.7rem;
  overflow: auto;
  border-right: 1px solid var(--line);
  background: var(--surface);
}
.rail button {
  display: grid;
  gap: 0.25rem;
  justify-items: center;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--muted);
}
.rail canvas {
  display: block;
  width: 100%;
  height: auto;
  background: var(--surface-3);
  border-radius: 3px;
  box-shadow: 0 0 0 1px var(--line);
}
.rail button:hover canvas {
  box-shadow: 0 0 0 2px var(--line-strong);
}
.rail button[aria-current] canvas {
  box-shadow: 0 0 0 2px var(--marker);
}
.rail button[aria-current] span {
  color: var(--marker-ink);
  font-weight: 700;
}
.rail span {
  font-size: 0.76rem;
}
@media (max-width: 899px) {
  .rail {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    padding: 0.55rem 0.75rem;
    gap: 0.7rem;
    border-top: 1px solid var(--line);
    border-right: 0;
    background: var(--glass-strong);
    scroll-snap-type: x proximity;
    overscroll-behavior-x: contain;
  }
  .rail button {
    flex: 0 0 74px;
    scroll-snap-align: center;
  }
  .rail canvas {
    height: 44px;
    object-fit: contain;
  }
}
</style>
