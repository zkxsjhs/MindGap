<!-- 阅读工具栏：返回与课件信息、翻页、缩放、缩略图 / 搜索 / 全屏开关、专注计时、页旁笔记与 AI 菜单。 -->
<script setup lang="ts">
import { ref, watch } from 'vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import PopMenu from '../../shell/components/base/PopMenu.vue'
import type { Course, StudyFile } from '../../shell/types/models'
import type { Task } from '../../notes-code-ai/ai/prompts'

const props = defineProps<{
  file?: StudyFile
  course?: Course
  page: number
  count: number
  fullscreen: boolean
  timerActive: boolean
  timerClock: string
  pageNoteCount: number
  preparing: boolean
  pageReady: boolean
}>()
const scale = defineModel<number>('scale', { required: true })
const rail = defineModel<boolean>('rail', { required: true })
const searchOpen = defineModel<boolean>('searchOpen', { required: true })
const side = defineModel<'notes' | ''>('side', { required: true })
const emit = defineEmits<{
  go: [page: number]
  toggleFullscreen: []
  focus: []
  ai: [task: Task, auto: boolean]
}>()

const zooms = [0.5, 0.75, 1, 1.25, 1.5, 2]
const pageInput = ref(props.page)
watch(
  () => props.page,
  (p) => (pageInput.value = p),
)
function go(p: number) {
  const target = Math.min(Math.max(1, Math.trunc(p) || 1), props.count || 1)
  if (target !== props.page) emit('go', target)
  else pageInput.value = target
}
function zoom(step: number) {
  const index = zooms.indexOf(scale.value)
  scale.value = zooms[Math.min(zooms.length - 1, Math.max(0, (index < 0 ? 2 : index) + step))]
}
// AI 菜单项：auto 为 true 的任务选完立即执行
const aiItems: { task: Task; name: string; desc: string; icon: string; auto: boolean }[] = [
  {
    task: 'explainSlide',
    name: '讲解这一页',
    desc: '用简单的话讲清这一页的内容',
    icon: 'wand',
    auto: true,
  },
  {
    task: 'slideToNote',
    name: '生成本页笔记',
    desc: '整理成笔记草稿，确认后保存',
    icon: 'notes',
    auto: true,
  },
  {
    task: 'askDeck',
    name: '就课件提问',
    desc: '围绕这份课件问任何问题',
    icon: 'send',
    auto: false,
  },
  {
    task: 'summarizeDeck',
    name: '总结整份课件',
    desc: '分段阅读全部页面，生成复习提纲',
    icon: 'list',
    auto: true,
  },
]
</script>
<template>
  <header class="bar">
    <div class="left">
      <RouterLink class="btn ghost icon" to="/library" aria-label="返回课件库" title="返回课件库">
        <StudyIcon name="back" :size="18" />
      </RouterLink>
      <div class="title">
        <h1 class="ellipsis">{{ file?.name || '课件不存在' }}</h1>
        <span v-if="course" class="course">
          <span class="dot" :style="{ background: course.color }" />
          {{ course.name }}
        </span>
      </div>
    </div>
    <div v-if="file && count" class="pager">
      <button
        class="btn ghost icon sm"
        :disabled="page <= 1"
        aria-label="上一页"
        @click="go(page - 1)"
      >
        <StudyIcon name="chevron-left" :size="18" />
      </button>
      <label class="page-box">
        <span class="sr-only">页码</span>
        <input
          v-model.number="pageInput"
          type="number"
          min="1"
          :max="count"
          class="num"
          @change="go(pageInput)"
          @keydown.enter="go(pageInput)"
        />
        <span class="num">/ {{ count }}</span>
      </label>
      <button
        class="btn ghost icon sm"
        :disabled="page >= count"
        aria-label="下一页"
        @click="go(page + 1)"
      >
        <StudyIcon name="chevron-right" :size="18" />
      </button>
    </div>
    <div v-if="file" class="right">
      <div class="zoom">
        <button
          class="btn ghost icon sm"
          :disabled="scale <= zooms[0]"
          aria-label="缩小"
          @click="zoom(-1)"
        >
          <StudyIcon name="zoom-out" :size="17" />
        </button>
        <label>
          <span class="sr-only">缩放</span>
          <select v-model.number="scale" class="num">
            <option v-for="z in zooms" :key="z" :value="z">
              {{ z === 1 ? '适应宽度' : Math.round(z * 100) + '%' }}
            </option>
          </select>
        </label>
        <button
          class="btn ghost icon sm"
          :disabled="scale >= zooms[zooms.length - 1]"
          aria-label="放大"
          @click="zoom(1)"
        >
          <StudyIcon name="zoom-in" :size="17" />
        </button>
      </div>
      <button
        class="btn ghost icon sm wide-only"
        :class="{ on: rail }"
        :aria-pressed="rail"
        title="缩略图"
        aria-label="缩略图"
        @click="rail = !rail"
      >
        <StudyIcon name="panel" :size="17" />
      </button>
      <button
        class="btn ghost icon sm"
        :class="{ on: searchOpen }"
        :aria-pressed="searchOpen"
        title="在课件中搜索（Ctrl + F）"
        aria-label="搜索课件"
        @click="searchOpen = !searchOpen"
      >
        <StudyIcon name="search" :size="17" />
      </button>
      <button
        class="btn ghost icon sm wide-only"
        :title="fullscreen ? '退出全屏' : '全屏阅读'"
        :aria-label="fullscreen ? '退出全屏' : '全屏阅读'"
        @click="emit('toggleFullscreen')"
      >
        <StudyIcon :name="fullscreen ? 'shrink' : 'expand'" :size="17" />
      </button>
      <button v-if="timerActive" class="btn sm timer" @click="emit('focus')">
        <span class="num">{{ timerClock }}</span>
      </button>
      <button v-else class="btn sm" @click="emit('focus')">
        <StudyIcon name="focus" :size="16" />
        <span class="wide-only">专注阅读</span>
      </button>
      <button
        class="btn sm"
        :class="{ on: side === 'notes' }"
        :aria-pressed="side === 'notes'"
        @click="side = side === 'notes' ? '' : 'notes'"
      >
        <StudyIcon name="notes" :size="16" />
        <span>笔记</span>
        <span v-if="pageNoteCount" class="count num">{{ pageNoteCount }}</span>
      </button>
      <PopMenu width="17rem">
        <template #trigger="{ toggle, open }">
          <button
            class="btn primary sm"
            :disabled="!pageReady || preparing"
            aria-haspopup="menu"
            :aria-expanded="open"
            @click="toggle"
          >
            <StudyIcon name="ai" :size="16" />
            {{ preparing ? '读取中…' : 'AI' }}
          </button>
        </template>
        <button
          v-for="item in aiItems"
          :key="item.task"
          role="menuitem"
          @click="emit('ai', item.task, item.auto)"
        >
          <StudyIcon :name="item.icon" :size="15" />
          <span class="item-text">
            <b>{{ item.name }}</b>
            <small>{{ item.desc }}</small>
          </span>
        </button>
      </PopMenu>
    </div>
  </header>
</template>
<style scoped>
.bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--line);
  background: var(--glass-strong);
  backdrop-filter: blur(16px) saturate(1.4);
  flex-wrap: wrap;
}
.left {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex: 1 1 14rem;
  min-width: 0;
}
.title {
  display: grid;
  min-width: 0;
  line-height: 1.25;
}
.title h1 {
  font-size: 1rem;
  font-weight: 650;
  letter-spacing: 0;
}
.course {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--muted);
}
.pager {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}
.page-box {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.9rem;
  color: var(--muted);
}
/* 覆盖 base.css 的全局输入框尺寸（那里用 :where() 降低了优先级），scoped 选择器直接生效 */
.page-box input {
  width: 3.6rem;
  min-height: 32px;
  padding: 0.2rem 0.35rem;
  text-align: center;
}
.right {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.zoom {
  display: flex;
  align-items: center;
  gap: 0.1rem;
  margin-right: 0.25rem;
}
.zoom select {
  width: auto;
  min-height: 32px;
  padding: 0.2rem 0.4rem;
  font-size: 0.85rem;
}
.btn.on {
  background: var(--pine-soft);
  border-color: transparent;
  color: var(--pine-ink);
}
.btn.timer {
  background: var(--marker-soft);
  border-color: transparent;
  color: var(--marker-ink);
  font-size: 0.95rem;
}
.count {
  min-width: 1.2rem;
  padding: 0 0.3rem;
  border-radius: 6px;
  background: var(--marker);
  color: var(--on-marker);
  font-size: 0.75rem;
}
@media (max-width: 899px) {
  .wide-only {
    display: none;
  }
  .zoom {
    display: none;
  }
}
@media (max-width: 639px) {
  .bar {
    gap: 0.4rem;
  }
  .left {
    flex-basis: 100%;
  }
  .pager {
    margin-right: auto;
  }
}
</style>
