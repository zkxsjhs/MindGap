<!-- 仅绘制当前页附近的缩略图，长课件不会一次占用数百张画布。 -->
<script setup lang="ts">
import { ref, watch, nextTick, onBeforeUnmount, computed } from 'vue'
import type { ReaderEngine } from '../../reader-core/engine'

const props = defineProps<{ engine: ReaderEngine; page: number; count: number }>()
const emit = defineEmits<{ select: [page: number]; error: [message: string] }>()
const rail = ref<HTMLElement>()
const pages = computed(() => {
  const start = Math.max(1, Math.min(props.page - 2, props.count - 4))
  return Array.from({ length: Math.min(5, props.count) }, (_, index) => start + index)
})
let generation = 0
watch(
  [pages, () => props.engine],
  async () => {
    const id = ++generation
    await nextTick()
    try {
      for (const canvas of rail.value?.querySelectorAll('canvas') ?? []) {
        if (id !== generation) return
        const page = Number(canvas.dataset.page)
        await props.engine.renderThumbnail(page, canvas)
      }
    } catch (error) {
      if (id === generation)
        emit('error', error instanceof Error ? error.message : '缩略图无法绘制')
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  generation++
})
</script>
<template>
  <nav ref="rail" class="reader-rail" aria-label="附近页面缩略图">
    <button
      v-for="n in pages"
      :key="n"
      type="button"
      :aria-current="n === page ? 'page' : undefined"
      :aria-label="'前往第 ' + n + ' 页'"
      @click="emit('select', n)"
    >
      <canvas :data-page="n" width="112" height="63"></canvas>
      <span>第 {{ n }} 页</span>
    </button>
  </nav>
</template>
<style scoped>
.reader-rail {
  display: grid;
  align-content: start;
  gap: 0.65rem;
  padding: 0.5rem;
}
.reader-rail button {
  width: 100%;
  min-height: 44px;
  border: 1px solid #c8cec7;
  border-radius: 5px;
  color: #364c40;
  background: white;
  padding: 0.25rem;
}
.reader-rail button[aria-current] {
  outline: 2px solid #416854;
}
.reader-rail canvas {
  display: block;
  width: 100%;
  height: auto;
}
.reader-rail span {
  font-size: 0.73rem;
}
</style>
