<!-- 管理可复用的代码片段。详情由 URL 标识，笔记中的引用也能直接打开。 -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { queryList } from '../core/query'
import { useSnippetsStore } from '../stores/snippets'
import { toast } from '../services/toast'
import type { Snippet } from '../types/models'
import BaseModal from '../components/base/BaseModal.vue'
import ListPager from '../components/notes/ListPager.vue'
import CodeBlock from '../components/snippets/CodeBlock.vue'
import SnippetForm from '../components/snippets/SnippetForm.vue'

const route = useRoute()
const router = useRouter()
const store = useSnippetsStore()
const keyword = ref('')
const language = ref('')
const starred = ref(false)
const sortBy = ref<'updatedAt' | 'useCount'>('updatedAt')
const page = ref(1)
const editing = ref(false)
const selected = computed(() => store.snippets.find((item) => item.id === route.query.id))
const rows = computed(() =>
  queryList(
    store.snippets.filter(
      (item) =>
        (!language.value || item.language === language.value) && (!starred.value || item.starred),
    ),
    {
      keyword: keyword.value,
      fields: ['title', 'description', 'code', 'tags'],
      sortBy: sortBy.value,
      order: 'desc',
      page: page.value,
      pageSize: 8,
    },
  ),
)
const actions = [
  { id: 'explainCode', label: '讲解代码' },
  { id: 'commentCode', label: '添加注释' },
  { id: 'reviewCode', label: '代码审查' },
  { id: 'analyzeComplexity', label: '分析复杂度' },
]
watch([keyword, language, starred, sortBy], () => {
  page.value = 1
})

function close() {
  editing.value = false
  if (route.query.id) void router.replace('/snippets')
}
function clearFilters() {
  keyword.value = ''
  language.value = ''
  starred.value = false
}
function save(item: Snippet) {
  store.saveSnippet(item)
  editing.value = false
  void router.replace({ path: '/snippets', query: { id: item.id } })
  toast('片段已保存')
}
async function copy(item: Snippet, reference: boolean) {
  try {
    await navigator.clipboard.writeText(reference ? '[[snippet:' + item.id + ']]' : item.code)
    if (!reference) store.markCopied(item.id)
    toast(reference ? '已复制笔记引用' : '已复制代码')
  } catch {
    toast('浏览器未授权剪贴板，请选中内容后手动复制')
  }
}
function remove(item: Snippet) {
  if (!window.confirm('删除片段「' + item.title + '」？相关笔记中的引用将显示已失效。')) return
  store.removeSnippet(item.id)
  close()
  toast('片段已删除')
}
function ask(task: string, snippet: Snippet) {
  window.dispatchEvent(
    new CustomEvent('study-ai', { detail: { task, kind: 'code', payload: snippet } }),
  )
}
</script>
<template>
  <main class="page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">开发工具</p>
        <h1>代码库</h1>
      </div>
      <button class="btn primary" @click="editing = true">＋ 新建片段</button>
    </header>
    <div class="panel filters">
      <label>
        搜索片段
        <input v-model="keyword" type="search" placeholder="标题、说明、代码或标签" />
      </label>
      <label>
        编程语言
        <select v-model="language">
          <option value="">全部语言</option>
          <option v-for="lang in ['C++', 'Python', 'JavaScript', 'Java']" :key="lang">
            {{ lang }}
          </option>
        </select>
      </label>
      <label>
        排序
        <select v-model="sortBy">
          <option value="updatedAt">最近更新</option>
          <option value="useCount">复制最多</option>
        </select>
      </label>
      <label class="check">
        <input v-model="starred" type="checkbox" />
        只看收藏
      </label>
    </div>
    <p v-if="route.query.id && !selected" role="status">该片段已删除或链接无效。</p>
    <div class="snippet-grid">
      <article v-for="item in rows.list" :key="item.id" class="panel snippet">
        <div class="toolbar">
          <span class="pill">{{ item.language }}</span>
          <button
            class="star"
            :aria-label="item.starred ? '取消收藏' : '收藏片段'"
            :aria-pressed="item.starred"
            @click="store.toggleStar(item.id)"
          >
            {{ item.starred ? '★' : '☆' }}
          </button>
        </div>
        <h2>
          <RouterLink :to="{ path: '/snippets', query: { id: item.id } }">
            {{ item.title }}
          </RouterLink>
        </h2>
        <p>{{ item.description || '暂无说明' }}</p>
        <small>{{ item.tags.join(' · ') }}　复制 {{ item.useCount }} 次</small>
      </article>
    </div>
    <div v-if="!rows.total" class="panel">
      <h2>没有匹配的代码片段</h2>
      <button class="btn" @click="clearFilters">清除筛选</button>
      <button class="btn primary" @click="editing = true">新建片段</button>
    </div>
    <ListPager
      v-bind="{ page: rows.page, pageCount: rows.pageCount, total: rows.total }"
      @change="page = $event"
    />
    <BaseModal
      v-if="editing || selected"
      :title="editing ? (selected ? '编辑片段' : '新建片段') : (selected?.title ?? '片段详情')"
      @close="close"
    >
      <SnippetForm v-if="editing" :snippet="selected" @save="save" @cancel="close" />
      <section v-else-if="selected">
        <span class="pill">{{ selected.language }}</span>
        <p>{{ selected.description }}</p>
        <CodeBlock :code="selected.code" :language="selected.language" />
        <div class="toolbar">
          <button class="btn primary" @click="copy(selected, false)">复制代码</button>
          <button class="btn" @click="copy(selected, true)">复制笔记引用</button>
          <button class="btn" @click="editing = true">编辑</button>
          <button class="btn" @click="remove(selected)">删除</button>
        </div>
        <div class="toolbar ai-actions">
          <button
            v-for="action in actions"
            :key="action.id"
            class="btn"
            @click="ask(action.id, selected)"
          >
            {{ action.label }}
          </button>
        </div>
      </section>
    </BaseModal>
  </main>
</template>
<style scoped>
.filters,
.snippet .toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  align-items: end;
}
.filters {
  margin-bottom: 1.2rem;
}
.filters label:not(.check) {
  flex: 1 1 8rem;
  min-width: 0;
  display: grid;
  gap: 0.3rem;
}
.check {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.snippet-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
  gap: 0.9rem;
}
.snippet {
  min-width: 0;
  overflow-wrap: anywhere;
}
.snippet .toolbar {
  justify-content: space-between;
  align-items: center;
}
.star {
  border: 0;
  background: transparent;
  color: #97591b;
  font-size: 1.6rem;
  cursor: pointer;
}
.snippet h2 {
  font-size: 1.13rem;
}
.snippet h2 a {
  color: inherit;
}
.snippet p,
.snippet small {
  color: #576658;
}
.ai-actions {
  margin-top: 1rem;
}
</style>
