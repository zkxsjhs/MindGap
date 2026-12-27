<!-- 插入引用：从代码库或课件库里挑一项，生成 [[snippet:id]] 或 [[slide:id#页码]]。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSnippetsStore } from '../../stores/snippets'
import { useFilesStore } from '../../../courseware/stores/files'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ anchorFile?: string; anchorPage?: number }>()
const emit = defineEmits<{ pick: [text: string] }>()
const snippets = useSnippetsStore()
const files = useFilesStore()
const tab = ref<'code' | 'slide'>(
  snippets.snippets.length || !files.files.length ? 'code' : 'slide',
)
const keyword = ref('')
const pickedFile = ref('')
const page = ref(1)

const codeRows = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return snippets.snippets
    .filter(
      (s) => !k || (s.title + ' ' + s.language + ' ' + s.tags.join(' ')).toLowerCase().includes(k),
    )
    .slice(0, 30)
})
const fileRows = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return files.files.filter((f) => !k || f.name.toLowerCase().includes(k)).slice(0, 30)
})
const chosen = computed(() => files.files.find((f) => f.id === pickedFile.value))

function chooseFile(id: string) {
  pickedFile.value = id
  page.value = id === props.anchorFile && props.anchorPage ? props.anchorPage : 1
}
function insertSlide() {
  if (!chosen.value) return
  const max = Math.max(1, chosen.value.pageCount || Number.MAX_SAFE_INTEGER)
  const p = Math.min(max, Math.max(1, Math.round(page.value) || 1))
  emit('pick', '[[slide:' + chosen.value.id + '#' + p + ']]')
}
</script>
<template>
  <div class="ref-picker" data-keep>
    <div class="seg" role="group" aria-label="引用类型">
      <button type="button" :aria-pressed="tab === 'code'" @click="tab = 'code'">代码片段</button>
      <button type="button" :aria-pressed="tab === 'slide'" @click="tab = 'slide'">课件页</button>
    </div>
    <input
      v-model="keyword"
      type="search"
      :placeholder="tab === 'code' ? '搜索代码片段' : '搜索课件'"
      aria-label="搜索引用"
    />

    <div v-if="tab === 'code'" class="rows">
      <button
        v-for="s in codeRows"
        :key="s.id"
        class="row-item"
        @click="emit('pick', '[[snippet:' + s.id + ']]')"
      >
        <StudyIcon name="snippets" :size="15" />
        <span class="ellipsis">{{ s.title }}</span>
        <small>{{ s.language }}</small>
      </button>
      <p v-if="!codeRows.length" class="muted small pad">
        {{ snippets.snippets.length ? '没有匹配的片段' : '代码库还是空的，先去存一段代码吧。' }}
      </p>
    </div>

    <template v-else>
      <div v-if="!chosen" class="rows">
        <button v-for="f in fileRows" :key="f.id" class="row-item" @click="chooseFile(f.id)">
          <StudyIcon name="file" :size="15" />
          <span class="ellipsis">{{ f.name }}</span>
          <small>{{ f.pageCount ? f.pageCount + ' 页' : '' }}</small>
        </button>
        <p v-if="!fileRows.length" class="muted small pad">
          {{ files.files.length ? '没有匹配的课件' : '课件库还是空的。' }}
        </p>
      </div>
      <form v-else class="page-pick" @submit.prevent="insertSlide">
        <p class="ellipsis">
          <b>{{ chosen.name }}</b>
        </p>
        <label class="row">
          第
          <input
            v-model.number="page"
            class="num"
            type="number"
            min="1"
            :max="chosen.pageCount || undefined"
            aria-label="页码"
          />
          页
          <span v-if="chosen.pageCount" class="muted small">共 {{ chosen.pageCount }} 页</span>
        </label>
        <div class="row">
          <button type="button" class="btn ghost sm" @click="pickedFile = ''">换一份</button>
          <span class="spacer" />
          <button class="btn primary sm">插入</button>
        </div>
      </form>
    </template>
  </div>
</template>
<style scoped>
.ref-picker {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem;
  padding: 0.35rem;
}
.ref-picker input[type='search'] {
  min-height: 34px;
}
.rows {
  display: grid;
  max-height: 15rem;
  overflow: auto;
}
.row-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  text-align: left;
  border: 0;
  background: transparent;
  padding: 0.45rem 0.5rem;
  border-radius: var(--r-sm);
  color: var(--ink);
  font-size: 0.88rem;
}
.row-item:hover {
  background: var(--surface-3);
}
.row-item small {
  color: var(--muted);
}
.pad {
  padding: 0.5rem;
}
.page-pick {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.6rem;
  padding: 0.2rem;
}
.page-pick input {
  width: 5rem;
  min-height: 32px;
}
</style>
