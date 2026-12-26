<!-- 课件画布：由外层控制页码和缩放，内部通过统一控制器渲染 PDF / PPTX。
     页码、页面文字和错误通过事件交给阅读页；左右方向键翻页。 -->
<script setup lang="ts">
import { ref, shallowRef, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ReaderController } from '../reader-core/controller'
import type { ReaderEngine, ReaderSource, ReaderType, SearchOptions } from '../reader-core/engine'
import type { UnsupportedStat } from '../core/pptxSupport'
import ReaderThumbnails from './ReaderThumbnails.vue'

const props = defineProps<{
  source: ReaderSource
  type: ReaderType
  page: number
  scale: number
  rail: boolean
}>()
const emit = defineEmits<{
  ready: [count: number]
  pageChange: [page: number]
  pageText: [text: string]
  error: [message: string]
  unsupported: [stats: UnsupportedStat[]]
}>()
const host = ref<HTMLElement>()
const paper = ref<HTMLElement>()
const count = ref(0)
const current = ref(1)
const loading = ref(false)
const error = ref('')
const engine = shallowRef<ReaderEngine>()
let observer: ResizeObserver | undefined
let width = 0
const controller = new ReaderController({
  onReady(total) {
    count.value = total
    engine.value = controller.engine
    emit('ready', total)
  },
  onPageChange(page) {
    current.value = page
    loading.value = false
    paper.value?.scrollTo({ top: 0 })
    emit('pageChange', page)
  },
  onPageText(text) {
    emit('pageText', text)
  },
  onUnsupported(stats) {
    emit('unsupported', stats)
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
    props.scale,
  )
}
async function open() {
  loading.value = true
  error.value = ''
  count.value = 0
  engine.value = undefined
  host.value?.replaceChildren()
  if (await controller.open(props.type, props.source)) {
    await nextTick()
    await goTo(props.page)
  }
}
watch(() => [props.type, props.source], open)
watch(
  () => props.page,
  (value) => {
    if (value !== current.value) void goTo(value)
  },
)
watch(
  () => props.scale,
  () => {
    if (count.value) void goTo(current.value)
  },
)
watch(
  () => props.rail,
  () =>
    void nextTick(() => {
      if (count.value) void goTo(current.value)
    }),
)
function keydown(event: KeyboardEvent) {
  if ((event.target as HTMLElement).matches('input,select,textarea,[contenteditable]')) return
  if (document.querySelector('dialog[open]')) return
  const next = ['ArrowRight', 'PageDown'].includes(event.key)
    ? 1
    : ['ArrowLeft', 'PageUp'].includes(event.key)
      ? -1
      : 0
  if (next) {
    event.preventDefault()
    void goTo(current.value + next)
  } else if (event.key === 'Home') void goTo(1)
  else if (event.key === 'End') void goTo(count.value)
}
onMounted(() => {
  void open()
  window.addEventListener('keydown', keydown)
  observer = new ResizeObserver((entries) => {
    const next = Math.round(entries[0]?.contentRect.width ?? 0)
    if (Math.abs(width - next) > 8 && count.value && !loading.value) void goTo(current.value)
    width = next
  })
  if (host.value) observer.observe(host.value)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keydown)
  observer?.disconnect()
  void controller.destroy().catch((reason) => controller.report(reason))
})
defineExpose({
  goTo,
  reload: open,
  getPageText: async (n: number) => (await engine.value?.getPageText(n)) ?? '',
  // 走 controller：切换课件或重新搜索时由内核自动取消上一次
  search: (keyword: string, options?: SearchOptions) => controller.search(keyword, options),
})
</script>
<template>
  <section class="viewer" :class="{ 'no-rail': !rail }">
    <ReaderThumbnails
      v-if="rail && engine && count"
      :engine="engine"
      :page="current"
      :count="count"
      @select="goTo"
    />
    <div ref="paper" class="paper-area" aria-label="课件正文">
      <div ref="host" class="paper" :class="{ busy: loading && count }" />
      <div v-if="loading && !count" class="loading">
        <div class="skeleton page-skel" />
        <p class="small muted">正在打开课件…</p>
      </div>
      <div v-if="error" class="error" role="alert">
        <p>{{ error }}</p>
        <button class="btn sm" @click="open">重新打开</button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.viewer {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  min-height: 0;
  height: 100%;
}
.viewer.no-rail {
  grid-template-columns: minmax(0, 1fr);
}
.paper-area {
  position: relative;
  overflow: auto;
  padding: clamp(0.75rem, 2vw, 1.5rem);
  background: transparent;
}
/* 宿主宽度固定为可用宽度（放大后的画布向右溢出并滚动），避免尺寸监听反复重绘 */
.paper {
  width: 100%;
  min-height: 120px;
  transition: opacity 0.15s;
}
.paper.busy {
  opacity: 0.55;
}
.paper > :deep(*) {
  display: block;
  margin: 0 auto;
  box-shadow: var(--shadow-lift);
  border-radius: 2px;
  background: var(--paper-page);
}
.loading {
  position: absolute;
  inset: 1.5rem;
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 0.75rem;
}
.page-skel {
  width: min(100%, 52rem);
  aspect-ratio: 16 / 9;
}
.error {
  display: grid;
  justify-items: center;
  gap: 0.6rem;
  margin: 2rem auto;
  padding: 1.25rem;
  max-width: 28rem;
  text-align: center;
  border-radius: var(--r-lg);
  background: var(--danger-soft);
  color: var(--danger);
}
/* 缩略图栏按全局三档断点收起：≤899 平板档隐藏，与阅读页侧栏/工具栏的断点一致 */
@media (max-width: 899px) {
  .viewer {
    grid-template-columns: minmax(0, 1fr);
  }
  .viewer :deep(.rail) {
    display: none;
  }
}
</style>
