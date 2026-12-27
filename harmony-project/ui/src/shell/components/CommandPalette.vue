<!-- 全局搜索与快捷操作（Ctrl/⌘ + K）：同时搜索课程、课件、笔记和代码片段，回车直接打开。 -->
<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useScheduleStore } from '../../timeline/stores/schedule'
import { useFilesStore } from '../../courseware/stores/files'
import { useNotesStore } from '../../notes-code/stores/notes'
import { useSnippetsStore } from '../../notes-code/stores/snippets'
import { useTimerStore } from '../../timeline/stores/timer'
import { cycleTheme } from '../services/theme'
import { toast } from '../services/toast'
import StudyIcon from './base/StudyIcon.vue'

const emit = defineEmits<{ close: [] }>()
const router = useRouter()
const schedule = useScheduleStore(),
  files = useFilesStore(),
  notes = useNotesStore(),
  snippets = useSnippetsStore(),
  timer = useTimerStore()
const query = ref('')
const active = ref(0)
const input = ref<HTMLInputElement>()
const closeButton = ref<HTMLButtonElement>()
const list = ref<HTMLElement>()

interface Item {
  id: string
  group: string
  icon: string
  label: string
  hint?: string
  color?: string
  run: () => void
}

const go = (to: string) => () => void router.push(to)
// 结果左侧的小贴片按栏目上色（见 tokens.css 的 --tone-*）
const tones: Record<string, string> = {
  'a-note': 'notes',
  'a-course': 'schedule',
  'a-snippet': 'snippets',
  home: 'today',
  schedule: 'schedule',
  focus: 'focus',
  play: 'focus',
  library: 'library',
  upload: 'library',
  notes: 'notes',
  snippets: 'snippets',
  palette: 'library',
}
const toneOf = (item: Item) => tones[item.id] ?? tones[item.icon] ?? 'settings'
const actions: Item[] = [
  { id: 'a-note', group: '操作', icon: 'plus', label: '新建笔记', run: go('/notes/new') },
  { id: 'a-course', group: '操作', icon: 'plus', label: '添加课程', run: go('/schedule?add=1') },
  { id: 'a-snippet', group: '操作', icon: 'plus', label: '新建代码片段', run: go('/snippets/new') },
  {
    id: 'a-import',
    group: '操作',
    icon: 'upload',
    label: '导入课件',
    run: go('/library?import=1'),
  },
  {
    id: 'a-focus',
    group: '操作',
    icon: 'play',
    label: '开始专注',
    run: () => {
      if (timer.timerState.phase === 'idle') {
        void timer.dispatch({ type: 'start', title: '自主学习' })
        toast('专注开始，加油', { tone: 'success' })
      }
      void router.push('/focus')
    },
  },
  {
    id: 'a-backup',
    group: '操作',
    icon: 'database',
    label: '数据与备份',
    run: go('/settings?section=data'),
  },
  {
    id: 'a-theme',
    group: '操作',
    icon: 'palette',
    label: '切换外观',
    hint: '跟随系统 / 浅色 / 深色',
    run: () => toast('外观：' + cycleTheme()),
  },
]
const pages: Item[] = [
  ['/', 'home', '今日'],
  ['/schedule', 'schedule', '课程表'],
  ['/focus', 'focus', '专注'],
  ['/library', 'library', '课件库'],
  ['/notes', 'notes', '笔记'],
  ['/snippets', 'snippets', '代码库'],
  ['/settings', 'settings', '设置'],
].map(([to, icon, label]) => ({ id: 'p' + to, group: '页面', icon, label, run: go(to) }))

const items = computed<Item[]>(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return [...actions, ...pages]
  const words = q.split(/\s+/)
  const match = (...texts: (string | undefined)[]) =>
    words.every((word) => texts.some((t) => t?.toLowerCase().includes(word)))
  const found: Item[][] = [
    schedule.courses
      .filter((c) => match(c.name, c.teacher, c.location))
      .map((c) => ({
        id: 'c' + c.id,
        group: '课程',
        icon: 'schedule',
        label: c.name,
        hint: [c.teacher, c.location].filter(Boolean).join('  '),
        color: c.color,
        run: go('/schedule?course=' + c.id),
      })),
    files.files
      .filter((f) => match(f.name))
      .map((f) => ({
        id: 'f' + f.id,
        group: '课件',
        icon: 'library',
        label: f.name,
        hint: f.pageCount ? '读到第 ' + f.lastPage + ' 页' : '',
        run: go('/reader/' + f.id + '?page=' + f.lastPage),
      })),
    notes.notes
      .filter((n) => match(n.title, n.content, ...n.tags.map((tag) => '#' + tag)))
      .map((n) => ({
        id: 'n' + n.id,
        group: '笔记',
        icon: 'notes',
        label: n.title,
        hint: n.content.replace(/\s+/g, ' ').slice(0, 40),
        run: go('/notes/' + n.id),
      })),
    snippets.snippets
      .filter((s) =>
        match(s.title, s.language, s.description, s.code, ...s.tags.map((tag) => '#' + tag)),
      )
      .map((s) => ({
        id: 's' + s.id,
        group: '代码',
        icon: 'snippets',
        label: s.title,
        hint: s.language,
        run: go('/snippets/' + s.id),
      })),
  ]
  // 各组轮流取一条，再按原来的分组展示，避免同名课件挤掉笔记。
  const counts = found.map(() => 0)
  let remaining = 30
  while (remaining && found.some((group, i) => counts[i] < group.length)) {
    found.forEach((group, i) => {
      if (remaining && counts[i] < group.length) {
        counts[i]++
        remaining--
      }
    })
  }
  return [
    ...found.flatMap((group, i) => group.slice(0, counts[i])),
    ...actions.filter((a) => match(a.label, a.hint)),
    ...pages.filter((p) => match(p.label)),
  ]
})
const groups = computed(() => {
  const map = new Map<string, { item: Item; index: number }[]>()
  items.value.forEach((item, index) => {
    map.set(item.group, [...(map.get(item.group) ?? []), { item, index }])
  })
  return [...map.entries()]
})
watch(query, () => {
  active.value = 0
  if (list.value) list.value.scrollTop = 0
})
function run(item?: Item) {
  if (!item) return
  emit('close')
  item.run()
}
function key(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Tab') {
    event.preventDefault()
    if (event.target === input.value) closeButton.value?.focus()
    else input.value?.focus()
    return
  }
  if (event.target === closeButton.value && event.key !== 'Escape') return
  const count = items.value.length
  if (event.key === 'ArrowDown') active.value = (active.value + 1) % Math.max(1, count)
  else if (event.key === 'ArrowUp') active.value = (active.value - 1 + count) % Math.max(1, count)
  else if (event.key === 'Enter') run(items.value[active.value])
  else if (event.key === 'Escape') emit('close')
  else return
  event.preventDefault()
  void nextTick(() =>
    list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }),
  )
}
const trigger = document.activeElement
onMounted(() => input.value?.focus())
onBeforeUnmount(() => {
  if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
})
</script>
<template>
  <div class="palette-scrim" @mousedown.self="emit('close')">
    <div class="palette" role="dialog" aria-modal="true" aria-label="搜索与快捷操作" @keydown="key">
      <div class="search">
        <StudyIcon name="search" :size="19" />
        <input
          ref="input"
          v-model="query"
          aria-label="搜索"
          placeholder="搜课程、课件、笔记、代码或操作"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          :aria-activedescendant="items.length ? 'palette-option-' + active : undefined"
        />
        <button
          ref="closeButton"
          class="btn ghost icon"
          aria-label="关闭搜索"
          @click="emit('close')"
        >
          <StudyIcon name="close" :size="18" />
        </button>
      </div>
      <div id="palette-list" ref="list" class="results" role="listbox">
        <section v-for="[group, rows] in groups" :key="group">
          <h3>{{ group }}</h3>
          <button
            v-for="{ item, index } in rows"
            :key="item.id"
            :id="'palette-option-' + index"
            role="option"
            tabindex="-1"
            @mousedown.prevent
            :aria-selected="index === active"
            @mousemove="active = index"
            @click="run(item)"
          >
            <span v-if="item.color" class="dot" :style="{ background: item.color }" />
            <span v-else class="tile" :data-tone="toneOf(item)">
              <StudyIcon :name="item.icon" :size="15" />
            </span>
            <span class="label ellipsis">{{ item.label }}</span>
            <span v-if="item.hint" class="hint ellipsis">{{ item.hint }}</span>
          </button>
        </section>
        <p v-if="!items.length" class="none">没有找到「{{ query }}」相关的内容</p>
      </div>
      <footer>
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        选择
        <kbd>Enter</kbd>
        打开
        <kbd>Esc</kbd>
        关闭
      </footer>
    </div>
  </div>
</template>
<style scoped>
.palette-scrim {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: var(--scrim);
  display: grid;
  justify-items: center;
  align-items: start;
  padding: 12vh 1rem 1rem;
  backdrop-filter: blur(6px);
}
.palette {
  width: min(38rem, 100%);
  background: var(--glass-strong);
  backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid var(--line);
  border-radius: var(--r-xl);
  box-shadow: var(--sheet-edge), var(--shadow-3);
  overflow: hidden;
  animation: drop 0.24s var(--ease-spring);
}
.search {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0 1rem;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
}
.search input {
  min-width: 0;
  border: 0;
  box-shadow: none;
  padding: 1rem 0;
  min-height: 56px;
  font-size: 1rem;
  background: transparent;
}
.results {
  max-height: min(55vh, 26rem);
  overflow: auto;
  padding: 0.4rem;
}
h3 {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--muted);
  padding: 0.6rem 0.65rem 0.3rem;
}
[role='option'] {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  padding: 0.55rem 0.65rem;
  border-radius: var(--r-md);
  color: var(--ink-2);
}
[role='option'][aria-selected='true'] {
  background: var(--pine-soft);
  color: var(--pine-ink);
  box-shadow: inset 3px 0 0 var(--pine);
}
[role='option'] .tile {
  width: 26px;
  height: 26px;
  border-radius: 8px;
}
[role='option'] .dot {
  margin: 0 9px;
}
.label {
  font-weight: 550;
  flex: 0 1 auto;
}
.hint {
  margin-left: auto;
  font-size: 0.8rem;
  color: var(--muted);
  max-width: 45%;
}
.none {
  padding: 1.5rem;
  text-align: center;
  color: var(--muted);
}
footer {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.55rem 1rem;
  border-top: 1px solid var(--line);
  font-size: 0.78rem;
  color: var(--muted);
  background: var(--surface-2);
}
footer kbd + kbd {
  margin-left: -0.15rem;
}
@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
}
@media (max-width: 639px) {
  .palette-scrim {
    padding: 0.75rem;
    grid-template-columns: minmax(0, 1fr);
  }
  .results {
    max-height: min(60dvh, calc(100dvh - 6rem));
    overscroll-behavior: contain;
  }
  .search {
    gap: 0.45rem;
    padding: 0 0.5rem 0 0.9rem;
  }
  .search input {
    font-size: 0.95rem;
  }
  footer {
    display: none;
  }
}
</style>
