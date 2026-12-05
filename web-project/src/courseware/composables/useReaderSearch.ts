// 阅读页搜索：搜索条开关、关键词与命中页；查找交给阅读画布的 search 完成，Ctrl + F 打开搜索条。
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'

// 阅读画布只约定 search 能力，组合式函数不依赖具体组件
export function useReaderSearch(options: {
  viewer: () => { search: (keyword: string) => Promise<number[]> } | undefined
  page: () => number
  count: () => number
  go: (page: number) => void
}) {
  const searchOpen = ref(false)
  const keyword = ref('')
  const hits = ref<number[]>([])
  const searched = ref(false)

  async function find() {
    const q = keyword.value.trim()
    const engine = options.viewer()
    if (!q || !engine) return
    hits.value = await engine.search(q)
    searched.value = true
    // 从当前页的下一页继续，没有更靠后的命中就回到第一处
    const next = hits.value.find((n) => n > options.page()) ?? hits.value[0]
    if (next) options.go(next)
  }
  function jumpHit(step: number) {
    if (!hits.value.length) return
    const index = hits.value.indexOf(options.page())
    const next = hits.value[(index + step + hits.value.length) % hits.value.length] ?? hits.value[0]
    options.go(next)
  }
  // 重新输入关键词后清除上一轮结果
  watch(keyword, () => {
    hits.value = []
    searched.value = false
  })
  function onKey(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && options.count()) {
      event.preventDefault()
      searchOpen.value = true
      void nextTick(() => document.getElementById('reader-search')?.focus())
    }
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
  return { searchOpen, keyword, hits, searched, find, jumpHit }
}
