<!-- 课件库读取元数据进行查询，上传时逐份保存并显示批次进度。 -->
<script setup lang="ts">
import { ref, computed } from 'vue'
import { queryList } from '../core/query'
import { useFilesStore } from '../stores/files'
import { useScheduleStore } from '../stores/schedule'
import { toast } from '../services/toast'
import BaseModal from '../components/base/BaseModal.vue'
import StudyIcon from '../components/base/StudyIcon.vue'
import type { StudyFile } from '../types/models'
const library = useFilesStore(),
  schedule = useScheduleStore()
const keyword = ref(''),
  kind = ref(''),
  sort = ref<'lastOpenedAt' | 'name'>('lastOpenedAt'),
  page = ref(1)
const result = computed(() =>
  queryList(library.files, {
    keyword: keyword.value,
    fields: ['name'],
    filters: kind.value ? { type: kind.value } : {},
    sortBy: sort.value,
    order: sort.value === 'name' ? 'asc' : 'desc',
    page: page.value,
    pageSize: 8,
  }),
)
const modal = ref(false),
  courseId = ref(''),
  pending = ref<File[]>([]),
  error = ref(''),
  busy = ref(false),
  progress = ref(0),
  removing = ref<StudyFile>()
function choose(event: Event) {
  pending.value = Array.from((event.target as HTMLInputElement).files ?? [])
  error.value = ''
}
function open() {
  pending.value = []
  courseId.value = ''
  error.value = ''
  modal.value = true
}
async function upload() {
  if (!pending.value.length) {
    error.value = '请先选择 PDF 或 PPTX 文件。'
    return
  }
  busy.value = true
  progress.value = 0
  error.value = ''
  const total = pending.value.length
  try {
    while (pending.value.length) {
      await library.add(pending.value[0], courseId.value || undefined)
      pending.value.shift()
      progress.value = (total - pending.value.length) / total
    }
    toast('课件已导入')
    modal.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : '导入失败，请重新选择或重试。'
  } finally {
    busy.value = false
  }
}
async function remove() {
  if (!removing.value) return
  busy.value = true
  try {
    await library.remove(removing.value.id)
    removing.value = undefined
    toast('课件已删除，笔记已保留')
  } catch {
    error.value = '删除失败，请重试。'
  } finally {
    busy.value = false
  }
}
function confirmRemoval(file: StudyFile) {
  removing.value = file
  error.value = ''
}
</script>
<template>
  <main class="page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">学习资料</p>
        <h1>课件库</h1>
      </div>
      <button class="btn primary" @click="open">
        <StudyIcon name="plus" :size="16" />
        导入课件
      </button>
    </header>
    <div class="panel stack">
      <div class="toolbar">
        <label>
          搜索课件
          <input v-model="keyword" type="search" placeholder="输入文件名" @input="page = 1" />
        </label>
        <label>
          格式
          <select v-model="kind" @change="page = 1">
            <option value="">全部格式</option>
            <option value="pdf">PDF</option>
            <option value="pptx">PPTX</option>
          </select>
        </label>
        <label>
          排序
          <select v-model="sort">
            <option value="lastOpenedAt">最近阅读</option>
            <option value="name">文件名称</option>
          </select>
        </label>
      </div>
      <div class="cards">
        <article v-for="f in result.list" :key="f.id" class="file-card">
          <div class="cover" :class="f.type">
            <span>{{ f.type.toUpperCase() }}</span>
            <StudyIcon :name="f.type === 'pdf' ? 'library' : 'schedule'" :size="46" />
          </div>
          <div class="file-info">
            <RouterLink :to="'/reader/' + f.id + '?page=' + f.lastPage">
              <h2>{{ f.name }}</h2>
            </RouterLink>
            <p>
              {{ schedule.courses.find((c) => c.id === f.courseId)?.name || '未关联课程' }} ·
              {{ f.pageCount ? f.pageCount + ' 页' : '首次打开后统计' }}
            </p>
            <div class="toolbar">
              <RouterLink class="btn" :to="'/reader/' + f.id + '?page=' + f.lastPage">
                阅读课件 →
              </RouterLink>
              <button class="text-btn" @click="confirmRemoval(f)">删除</button>
            </div>
          </div>
        </article>
      </div>
      <p v-if="!result.total" class="empty">
        没有符合条件的课件。
        <button class="text-btn" @click="open">导入第一份课件</button>
      </p>
      <div v-if="result.pageCount > 1" class="toolbar">
        <button :disabled="result.page <= 1" @click="page = result.page - 1">上一页</button>
        {{ result.page }} / {{ result.pageCount }}
        <button :disabled="result.page >= result.pageCount" @click="page = result.page + 1">
          下一页
        </button>
      </div>
    </div>
    <BaseModal v-if="modal" title="导入本地课件" @close="!busy && (modal = false)">
      <form class="stack" @submit.prevent="upload">
        <label>
          课件文件
          <input type="file" accept=".pdf,.pptx" multiple :disabled="busy" @change="choose" />
        </label>
        <label>
          关联课程
          <select v-model="courseId" :disabled="busy">
            <option value="">未关联课程</option>
            <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
        <progress v-if="busy" :value="progress || undefined" max="1" aria-label="导入进度" />
        <p v-if="error" role="alert">{{ error }}</p>
        <button :disabled="busy" class="btn primary">
          {{ busy ? '正在写入本机…' : '确认导入' }}
        </button>
      </form>
    </BaseModal>
    <BaseModal v-if="removing" title="删除课件" @close="!busy && (removing = undefined)">
      <p>删除「{{ removing.name }}」？关联笔记将保留并显示「课件已删除」。</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="btn" :disabled="busy" @click="remove">确认删除</button>
    </BaseModal>
  </main>
</template>
<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 215px), 1fr));
  gap: 1rem;
}
.file-card {
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}
.cover {
  height: 82px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.4rem;
  color: #45654b;
  background: repeating-linear-gradient(45deg, #e8eeda 0 12px, #dee7d0 12px 13px);
}
.cover.pptx {
  background: repeating-linear-gradient(45deg, #f4e1cf 0 12px, #ecd6c0 12px 13px);
  color: #8d5a39;
}
.cover span {
  font: 700 0.95rem monospace;
  letter-spacing: 0.12em;
}
.file-info {
  padding: 1rem;
}
.file-info h2 {
  overflow-wrap: anywhere;
  margin: 0;
}
.file-info p {
  color: var(--muted);
  font-size: 0.82rem;
  margin: 0.6rem 0 1.2rem;
}
</style>
