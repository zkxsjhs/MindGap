// 阅读页搜索：搜索条开关、关键词、命中页与进度；查找交给阅读画布的 search 完成，
// 支持随时取消，切换课件或重新搜索时自动取消上一次；Ctrl + F 打开搜索条。
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import type { SearchProgress } from '../reader-core/engine'

// 阅读画布只约定 search 能力，组合式函数不依赖具体组件
export function useReaderSearch(options: {
  viewer: () =>
    | {
        search: (
          keyword: string,
          searchOptions?: { signal?: AbortSignal; onProgress?(progress: SearchProgress): void },
        ) => Promise<number[]>
      }
    | undefined
  page: () => number
  count: () => number
  go: (page: number) => void
}) {
  const searchOpen = ref(false)
  const keyword = ref('')
  const hits = ref<number[]>([])
  const searched = ref(false)
  const searching = ref(false)
  const progress = ref({ searched: 0, total: 0 })
  let searchAbort: AbortController | undefined

  async function find() {
    const q = keyword.value.trim()
    const engine = options.viewer()
    if (!q || !engine) return
    // 新搜索自动取消上一次
    searchAbort?.abort()
    const abort = new AbortController()
    searchAbort = abort
    hits.value = []
    searched.value = false
    searching.value = true
    progress.value = { searched: 0, total: options.count() }
    try {
      const found = await engine.search(q, {
        signal: abort.signal,
        onProgress: (p) => {
          progress.value = { searched: p.searched, total: p.total }
          hits.value = p.hits
        },
      })
      if (searchAbort !== abort) return
      hits.value = found
      searched.value = true
      // 从当前页的下一页继续，没有更靠后的命中就回到第一处
      const next = found.find((n) => n > options.page()) ?? found[0]
      if (next) options.go(next)
    } catch {
      // 取消（手动、切换课件或重新搜索）不算失败：进度回调里已带回的部分命中保留
      if (searchAbort === abort) searched.value = hits.value.length > 0
    } finally {
      if (searchAbort === abort) {
        searchAbort = undefined
        searching.value = false
      }
    }
  }
  function cancel() {
    searchAbort?.abort()
  }
  function jumpHit(step: number) {
    if (!hits.value.length) return
    const index = hits.value.indexOf(options.page())
    const next = hits.value[(index + step + hits.value.length) % hits.value.length] ?? hits.value[0]
    options.go(next)
  }
  // 重新输入关键词：取消进行中的搜索并清除上一轮结果
  watch(keyword, () => {
    searchAbort?.abort()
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
  onBeforeUnmount(() => {
    searchAbort?.abort()
    window.removeEventListener('keydown', onKey)
  })
  return { searchOpen, keyword, hits, searched, searching, progress, find, cancel, jumpHit }
}
