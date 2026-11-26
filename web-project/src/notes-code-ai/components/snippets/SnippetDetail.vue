<!-- 代码片段详情：复制、复制引用、写进笔记、下载、AI 讲解，并列出引用了它的笔记。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { Snippet } from '../../../shell/types/models'
import type { Task } from '../../ai/prompts'
import { useSnippetsStore } from '../../stores/snippets'
import { useNotesStore } from '../../stores/notes'
import { useScheduleStore } from '../../../timeline/stores/schedule'
import { openAi } from '../../services/aiBus'
import { toast } from '../../../shell/services/toast'
import { downloadText } from '../../../shell/services/download'
import { languageExt } from '../../services/highlight'
import { renderMarkdown } from '../../services/markdown'
import { relativeTime } from '../../../timeline/core/time'
import CodeBlock from './CodeBlock.vue'
import PopMenu from '../../../shell/components/base/PopMenu.vue'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ snippet: Snippet }>()
const emit = defineEmits<{ edit: []; remove: []; back: [] }>()
const router = useRouter()
const library = useSnippetsStore()
const notes = useNotesStore()
const schedule = useScheduleStore()
const wrap = ref(false)
const copied = ref(false)

const lines = computed(() => props.snippet.code.split('\n').length)
const usedBy = computed(() =>
  notes.notes.filter((n) => n.content.includes('[[snippet:' + props.snippet.id + ']]')),
)
const descHtml = computed(() =>
  props.snippet.description ? renderMarkdown(props.snippet.description) : '',
)
const aiTasks: { task: Task; name: string; desc: string }[] = [
  { task: 'explainCode', name: '逐段讲解', desc: '说清每一部分在做什么' },
  { task: 'commentCode', name: '加上注释', desc: '生成带注释的版本，确认后替换' },
  { task: 'reviewCode', name: '找问题', desc: '边界情况、隐藏 bug 和写法建议' },
  { task: 'analyzeComplexity', name: '分析复杂度', desc: '时间、空间复杂度和推导过程' },
]

async function copy(text: string, message: string, count = false) {
  try {
    await navigator.clipboard.writeText(text)
    if (count) {
      library.markCopied(props.snippet.id)
      copied.value = true
      setTimeout(() => (copied.value = false), 1600)
    }
    toast(message, { tone: 'success' })
  } catch {
    toast('浏览器不允许访问剪贴板，请手动选中复制', { tone: 'error' })
  }
}
function download() {
  const name = props.snippet.title.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) || 'snippet'
  downloadText(props.snippet.code + '\n', name + '.' + languageExt(props.snippet.language))
}
function toNote() {
  void router.push({
    path: '/notes/new',
    query: {
      snippet: props.snippet.id,
      ...(props.snippet.courseId ? { course: props.snippet.courseId } : {}),
    },
  })
}
function ask(task: Task) {
  const s = props.snippet
  openAi(
    task,
    'code',
    { id: s.id, title: s.title, code: s.code, language: s.language, courseId: s.courseId },
    true,
  )
}
</script>

<template>
  <article class="detail">
    <header class="bar">
      <button class="btn ghost icon back" aria-label="返回代码列表" @click="emit('back')">
        <StudyIcon name="back" :size="18" />
      </button>
      <span class="spacer" />
      <button
        class="btn ghost icon"
        :class="{ starred: snippet.starred }"
        :aria-pressed="snippet.starred"
        :aria-label="snippet.starred ? '取消收藏' : '收藏'"
        :title="snippet.starred ? '取消收藏' : '收藏'"
        @click="library.toggleStar(snippet.id)"
      >
        <StudyIcon name="star" :size="17" />
      </button>
      <PopMenu width="16.5rem">
        <template #trigger="{ toggle, open }">
          <button class="btn sm ai-btn" aria-haspopup="menu" :aria-expanded="open" @click="toggle">
            <StudyIcon name="ai" :size="15" />
            AI 讲解
          </button>
        </template>
        <button v-for="t in aiTasks" :key="t.task" role="menuitem" @click="ask(t.task)">
          <StudyIcon name="wand" :size="15" />
          <span class="item-text">
            <b>{{ t.name }}</b>
            <small>{{ t.desc }}</small>
          </span>
        </button>
      </PopMenu>
      <button class="btn sm" @click="emit('edit')">
        <StudyIcon name="edit" :size="15" />
        编辑
      </button>
      <PopMenu width="13rem">
        <template #trigger="{ toggle, open }">
          <button
            class="btn ghost icon"
            aria-label="更多操作"
            aria-haspopup="menu"
            :aria-expanded="open"
            @click="toggle"
          >
            <StudyIcon name="more" :size="18" />
          </button>
        </template>
        <button
          role="menuitem"
          @click="copy('[[snippet:' + snippet.id + ']]', '已复制引用，粘贴到任意笔记里即可')"
        >
          <StudyIcon name="link" :size="15" />
          复制笔记引用
        </button>
        <button role="menuitem" @click="download">
          <StudyIcon name="download" :size="15" />
          下载为 .{{ languageExt(snippet.language) }} 文件
        </button>
        <hr />
        <button role="menuitem" class="danger-item" @click="emit('remove')">
          <StudyIcon name="trash" :size="15" />
          删除片段
        </button>
      </PopMenu>
    </header>

    <div class="content">
      <h2>{{ snippet.title }}</h2>
      <div class="meta">
        <span class="lang">{{ snippet.language }}</span>
        <RouterLink
          v-if="schedule.courseName(snippet.courseId)"
          class="chip course"
          :to="{ path: '/schedule', query: { course: snippet.courseId } }"
        >
          <i class="dot" :style="{ background: schedule.courseColor(snippet.courseId) }" />
          {{ schedule.courseName(snippet.courseId) }}
        </RouterLink>
        <span v-for="t in snippet.tags" :key="t" class="tag">#{{ t }}</span>
      </div>
      <div v-if="descHtml" class="prose desc" v-html="descHtml"></div>

      <div class="code-head">
        <span class="muted small">{{ lines }} 行</span>
        <span class="spacer" />
        <label class="check small">
          <input v-model="wrap" type="checkbox" />
          自动换行
        </label>
        <button
          class="btn sm"
          :class="{ primary: !copied }"
          @click="copy(snippet.code, '已复制代码', true)"
        >
          <StudyIcon :name="copied ? 'check' : 'copy'" :size="15" />
          {{ copied ? '已复制' : '复制代码' }}
        </button>
      </div>
      <CodeBlock :code="snippet.code" :language="snippet.language" :wrap="wrap" />

      <dl class="facts small">
        <div>
          <dt>复制</dt>
          <dd class="num">{{ snippet.useCount }} 次</dd>
        </div>
        <div>
          <dt>更新</dt>
          <dd>{{ relativeTime(snippet.updatedAt) }}</dd>
        </div>
        <div>
          <dt>创建</dt>
          <dd>{{ new Date(snippet.createdAt).toLocaleDateString('zh-CN') }}</dd>
        </div>
      </dl>

      <section class="used">
        <div class="used-head">
          <h3>引用了它的笔记</h3>
          <button class="btn ghost sm" @click="toNote">
            <StudyIcon name="plus" :size="14" />
            写一篇笔记引用它
          </button>
        </div>
        <ul v-if="usedBy.length">
          <li v-for="n in usedBy" :key="n.id">
            <RouterLink :to="'/notes/' + n.id">
              <StudyIcon name="notes" :size="14" />
              {{ n.title }}
            </RouterLink>
          </li>
        </ul>
        <p v-else class="muted small">
          还没有笔记引用这段代码。在笔记里点「插入引用」就能链接过来。
        </p>
      </section>
    </div>
  </article>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}
.bar {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid var(--line);
}
.back {
  display: none;
}
.starred {
  color: var(--marker-ink);
  background: var(--marker-soft) !important;
}
.ai-btn {
  color: var(--pine-ink);
  border-color: color-mix(in srgb, var(--pine) 30%, transparent);
  background: var(--pine-soft);
}
.content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 1.1rem clamp(0.9rem, 2.5vw, 1.6rem) 2rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
h2 {
  font-size: 1.45rem;
  letter-spacing: -0.01em;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-top: -0.3rem;
}
.lang {
  font-family: var(--font-code);
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.15rem 0.55rem;
  border-radius: var(--r-sm);
  background: var(--ink);
  color: var(--bg);
}
.course {
  text-decoration: none;
  min-height: 28px;
}
.desc {
  font-size: 0.93rem;
  color: var(--ink-2);
  padding: 0.7rem 0.9rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
}
.code-head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: -0.35rem;
}
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.75rem;
  margin: 0;
}
.facts div {
  display: flex;
  gap: 0.4rem;
}
.facts dt {
  color: var(--muted);
}
.facts dd {
  margin: 0;
  font-weight: 600;
}
.used {
  border-top: 1px solid var(--line);
  padding-top: 0.85rem;
}
.used-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.4rem;
}
.used h3 {
  font-size: 0.95rem;
}
.used ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.2rem;
}
.used a {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}
@media (max-width: 899px) {
  .back {
    display: inline-flex;
  }
}
</style>
