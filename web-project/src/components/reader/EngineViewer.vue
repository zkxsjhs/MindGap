<!-- 课件工具栏通过统一控制器翻页；页码和提取的文字交给外层保存和使用。 -->
<script setup lang="ts">
import { ref, shallowRef, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ReaderController } from '../../reader-core/controller'
import type { ReaderEngine, ReaderSource, ReaderType } from '../../reader-core/engine'
import ReaderThumbnails from './ReaderThumbnails.vue'
const props = defineProps<{ source: ReaderSource; type: ReaderType; page: number }>()
const emit = defineEmits<{
  ready: [count: number]
  pageChange: [page: number]
  pageText: [text: string]
  error: [message: string]
}>()
const host = ref<HTMLElement>()
const count = ref(0)
const current = ref(1)
const scale = ref(1)
const loading = ref(false)
const error = ref('')
const keyword = ref('')
const hits = ref<number[]>([])
const searched = ref(false)
const searching = ref(false)
const engine = shallowRef<ReaderEngine>()
let observer: ResizeObserver | undefined
let width = 0
let searchId = 0
const controller = new ReaderController({
  onReady(total) {
    count.value = total
    engine.value = controller.engine
    emit('ready', total)
  },
  onPageChange(page) {
    current.value = page
    loading.value = false
    emit('pageChange', page)
  },
  onPageText(text) {
    emit('pageText', text)
  },
  onError(message) {
    error.value = message
    loading.value = false
    emit('error', message)
  },
})

async function goTo(page: number) {
  if (!host.value || !count.value) return
  loading.value = true
  error.value = ''
  await controller.show(
    Math.min(count.value, Math.max(1, Math.trunc(page) || 1)),
    host.value,
    scale.value,
  )
}
async function open() {
  loading.value = true
  error.value = ''
  count.value = 0
  engine.value = undefined
  hits.value = []
  searched.value = false
  searching.value = false
  searchId++
  scale.value = 1
  host.value?.replaceChildren()
  if (await controller.open(props.type, props.source)) {
    await nextTick()
    await goTo(props.page)
  }
}
async function find() {
  const id = ++searchId
  searching.value = true
  searched.value = false
  try {
    const result = await engine.value?.search(keyword.value)
    if (id !== searchId) return
    hits.value = result || []
    searched.value = true
    if (hits.value[0]) await goTo(hits.value[0])
  } catch (reason) {
    if (id === searchId) controller.report(reason)
  } finally {
    if (id === searchId) searching.value = false
  }
}
function keydown(event: KeyboardEvent) {
  if ((event.target as HTMLElement).matches('input,select,textarea,button,[contenteditable]'))
    return
  const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (offset) {
    event.preventDefault()
    void goTo(current.value + offset)
  }
}
watch(() => [props.type, props.source], open)
watch(
  () => props.page,
  (value) => {
    if (value !== current.value) void goTo(value)
  },
)
watch(scale, () => {
  if (count.value) void goTo(current.value)
})
watch(keyword, () => {
  searchId++
  hits.value = []
  searching.value = searched.value = false
})
onMounted(() => {
  void open()
  observer = new ResizeObserver((entries) => {
    const next = Math.round(entries[0]?.contentRect.width ?? 0)
    if (width !== next && count.value && !loading.value) void goTo(current.value)
    width = next
  })
  if (host.value) observer.observe(host.value)
})
onBeforeUnmount(() => {
  searchId++
  observer?.disconnect()
  void controller.destroy().catch((reason) => controller.report(reason))
})
defineExpose({ getPageText: async (n: number) => (await engine.value?.getPageText(n)) ?? '' })
</script>
<template>
  <section
    class="engine-viewer"
    tabindex="0"
    aria-label="课件阅读器，左右方向键翻页"
    @keydown="keydown"
  >
    <div class="reader-controls">
      <button type="button" :disabled="!count || current <= 1" @click="goTo(current - 1)">
        上一页
      </button>
      <label
        >页码
        <input
          type="number"
          :value="current"
          min="1"
          :max="count"
          :disabled="!count"
          @change="goTo(Number(($event.target as HTMLInputElement).value))"
        />
        / {{ count }}</label
      >
      <button type="button" :disabled="current >= count" @click="goTo(current + 1)">下一页</button>
      <label
        >缩放
        <select v-model.number="scale">
          <option v-for="n in [0.75, 1, 1.25, 1.5, 2]" :key="n" :value="n">
            {{ Math.round(n * 100) }}%
          </option>
        </select></label
      >
    </div>
    <form class="reader-controls" @submit.prevent="find">
      <label>页内文字 <input v-model="keyword" type="search" placeholder="搜索整份课件" /></label>
      <button :disabled="!count || !keyword.trim() || searching">
        {{ searching ? '查找中…' : '查找' }}
      </button>
      <label v-if="hits.length"
        >匹配页
        <select
          :value="hits.includes(current) ? current : ''"
          @change="goTo(Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="n in hits" :key="n" :value="n">{{ n }}</option>
        </select></label
      >
      <span v-else-if="searched" role="status">没有匹配的页面</span>
    </form>
    <p v-if="loading" role="status">正在读取课件…</p>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="open">重试</button></p>
    <div class="reader-spread">
      <ReaderThumbnails
        v-if="engine && count"
        :engine="engine"
        :page="current"
        :count="count"
        @select="goTo"
        @error="(message) => controller.report(message)"
      />
      <div ref="host" class="reader-paper" aria-label="课件正文"></div>
    </div>
  </section>
</template>
<style scoped>
.engine-viewer {
  min-width: 0;
  color: #243b30;
}
.reader-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin: 0 0 0.7rem;
}
.reader-controls input,
.reader-controls select,
.reader-controls button {
  font: inherit;
  max-width: 100%;
  min-height: 36px;
}
.reader-controls input[type='number'] {
  width: 4.25rem;
}
.reader-controls input[type='search'] {
  width: 10rem;
}
.reader-spread {
  display: grid;
  grid-template-columns: minmax(60px, 90px) minmax(0, 1fr);
  align-items: start;
  background: #e6e9e3;
  border-radius: 8px;
  overflow: hidden;
}
.reader-paper {
  min-width: 0;
  min-height: 140px;
  overflow: auto;
}
.reader-paper :deep(canvas) {
  display: block;
}
@media (max-width: 639px) {
  .reader-spread {
    display: block;
  }
  .reader-rail {
    display: none;
  }
  .reader-controls {
    font-size: 0.85rem;
  }
}
</style>
