<!-- AI 助手：右侧抽屉（手机上全屏）。自动带上当前课件页、笔记或代码，材料可以逐项取消；
     还没连接 AI 时先引导用户填写自己的服务和密钥。 -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '../../../shell/stores/settings'
import { useAiStore } from '../../stores/ai'
import { buildContext, type AiPayload, type ContextItem } from '../../core/ai-context'
import { taskNames, prompt, type Task, type Message } from '../../ai/prompts'
import { getProvider, aiStatus, aiLabel } from '../../ai/provider'
import { execute, writesSource, type Draft } from '../../ai/execute'
import { aiOpen, aiRequest, closeAi } from '../../services/aiBus'
import { renderMarkdown } from '../../services/markdown'
import { toast } from '../../../shell/services/toast'
import { confirmDialog } from '../../../shell/services/confirm'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'
import ConfirmPreview from './ConfirmPreview.vue'

const router = useRouter()
const settings = useSettingsStore()
const store = useAiStore()

const task = ref<Task>('chat')
const kind = ref('chat')
const payload = ref<AiPayload>({})
const contexts = ref<ContextItem[]>([])
const selected = ref<boolean[]>([])
const showSource = ref(false)
const question = ref('')
const chatId = ref('')
const error = ref('')
const partial = ref('')
const progress = ref('')
const draft = ref<Draft>()
const busy = ref(false)
const includeDeck = ref(true)
const view = ref<'chat' | 'history'>('chat')
const scroller = ref<HTMLElement>()
const composer = ref<HTMLTextAreaElement>()
let controller: AbortController | undefined

const status = computed(() => aiStatus(settings.ai))
const statusText = computed(() => aiLabel(settings.ai))
const conversation = computed(() => store.conversations.find((c) => c.id === chatId.value))
const groups: Record<string, Task[]> = {
  slide: ['explainSlide', 'slideToNote', 'askDeck', 'summarizeDeck'],
  note: ['summarizeNote', 'polishNote', 'outlineNote', 'quizFromNote'],
  code: ['explainCode', 'commentCode', 'reviewCode', 'analyzeComplexity'],
  schedule: ['parseTimetable'],
}
const quick = computed(() => groups[kind.value] ?? [])
const contextTitle = computed(() => {
  const p = payload.value
  if (kind.value === 'slide') return (p.title ?? '课件') + ' 第 ' + (p.page ?? 1) + ' 页'
  if (kind.value === 'note') return '笔记：' + (p.title ?? '')
  if (kind.value === 'code') return '代码：' + (p.title ?? '')
  if (kind.value === 'schedule') return '课表文本'
  return ''
})

function applyRequest() {
  const request = aiRequest.value
  if (!request) return
  cancel()
  kind.value = request.kind
  payload.value = request.payload
  task.value = request.task
  const items = buildContext(request.kind, request.payload)
  if (request.kind === 'schedule')
    items.push({ label: '原始课表', text: request.payload.text ?? '' })
  contexts.value = items
  selected.value = items.map(() => true)
  showSource.value = false
  error.value = ''
  draft.value = undefined
  view.value = 'chat'
  if (request.autoSend && status.value !== 'off') void submit()
  else void nextTick(() => composer.value?.focus())
}
watch(() => aiRequest.value?.nonce, applyRequest, { immediate: true })

function render(text: string) {
  return renderMarkdown(text)
}
function scrollDown() {
  void nextTick(() => {
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
  })
}
watch(partial, scrollDown)
watch(() => conversation.value?.messages.length, scrollDown)

function cancel() {
  controller?.abort()
}
function messages(q: string, materials: string[]): Message[] {
  const [system, last] = prompt(task.value, q, materials, settings.ai.prefs)
  const history: Message[] =
    task.value === 'chat'
      ? (conversation.value?.messages ?? [])
          .filter((m) => !m.error)
          .slice(-8)
          .map((m) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content.slice(0, 4000),
          }))
      : []
  return [system, ...history, last]
}

async function submit(override?: string) {
  if (busy.value) return
  if (status.value === 'off') {
    error.value = '还没有连接 AI，请先在设置中填写服务和 API Key，或开启体验模式。'
    return
  }
  const questionText =
    (override ?? question.value).trim() || (task.value !== 'chat' ? taskNames[task.value] : '')
  if (!questionText) {
    composer.value?.focus()
    return
  }
  busy.value = true
  error.value = ''
  partial.value = ''
  draft.value = undefined
  progress.value = ''
  controller = new AbortController()
  const signal = controller.signal
  const provider = getProvider(settings.ai, settings.simulateError)
  const materials = contexts.value.filter((_, i) => selected.value[i]).map((c) => c.text)
  if (!chatId.value) chatId.value = store.create(questionText)
  store.append(chatId.value, 'user', questionText)
  if (override === undefined) question.value = ''
  try {
    if (writesSource(task.value) && !selected.value[0])
      throw new Error('请勾选第一项原文，再生成可写回的草稿。')
    const { answer, draft: proposal } = await execute(
      provider,
      {
        task: task.value,
        messages: messages(questionText, materials),
        signal,
        language: payload.value.language,
      },
      {
        payload: payload.value,
        prefs: settings.ai.prefs,
        question: questionText,
        includeDeck: includeDeck.value,
        onToken: (token) => {
          partial.value += token
        },
        onProgress: (n) => {
          progress.value = '正在分段阅读课件，已完成 ' + n + ' 段'
        },
      },
    )
    draft.value = proposal
    signal.throwIfAborted()
    store.append(chatId.value, 'assistant', answer)
    if (settings.ai.verifiedAt === 0 && !settings.ai.useMock) settings.ai.verifiedAt = Date.now()
  } catch (cause) {
    const stopped = signal.aborted
    if (stopped && partial.value)
      store.append(chatId.value, 'assistant', partial.value + '\n\n（已停止生成）')
    error.value = stopped
      ? partial.value
        ? ''
        : '已停止。'
      : cause instanceof Error
        ? cause.message
        : '请求失败，请重试。'
  } finally {
    busy.value = false
    partial.value = ''
    progress.value = ''
    task.value = 'chat'
  }
}

function runQuick(t: Task) {
  task.value = t
  void submit(taskNames[t])
}
function retry() {
  const lastUser = [...(conversation.value?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'user')
  if (!lastUser) return
  // 去掉上一次的提问，重新发送
  if (conversation.value?.messages.at(-1)?.role === 'user') store.removeLast(chatId.value)
  void submit(lastUser.content)
}
function regenerate() {
  const list = conversation.value?.messages ?? []
  if (list.at(-1)?.role !== 'assistant') return
  store.removeLast(chatId.value)
  retry()
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast('已复制', { tone: 'success' })
  } catch {
    toast('浏览器没有允许访问剪贴板，请手动选中复制')
  }
}
function newChat() {
  cancel()
  chatId.value = ''
  error.value = ''
  draft.value = undefined
  view.value = 'chat'
  void nextTick(() => composer.value?.focus())
}
function openChat(id: string) {
  chatId.value = id
  view.value = 'chat'
  scrollDown()
}
async function removeChat(id: string, title: string) {
  if (
    !(await confirmDialog({
      title: '删除这段对话？',
      message: '「' + title + '」的全部消息会被删除。',
      confirmText: '删除',
      danger: true,
    }))
  )
    return
  store.remove(id)
  if (chatId.value === id) chatId.value = ''
}
function useMock() {
  settings.ai.useMock = true
  toast('已开启体验模式：回复是固定示例，连接真实 AI 后可在设置中关闭', { tone: 'success' })
}
function goConnect() {
  closeAi()
  void router.push('/settings?section=ai')
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    void submit()
  }
}
function autosize() {
  const el = composer.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 180) + 'px'
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && aiOpen.value && !document.querySelector('dialog[open]')) closeAi()
}
function time(ms: number) {
  return new Date(ms).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  cancel()
  window.removeEventListener('keydown', onKey)
})
</script>
<template>
  <Transition name="drawer">
    <aside v-show="aiOpen" class="ai-drawer" aria-label="AI 助手">
      <header class="head">
        <div class="title">
          <span class="tile ai"><StudyIcon name="ai" :size="17" /></span>
          <h2>AI 助手</h2>
          <RouterLink
            to="/settings?section=ai"
            class="status"
            :class="status"
            title="AI 连接设置"
            @click="closeAi"
          >
            <i />
            {{ statusText }}
          </RouterLink>
        </div>
        <div class="toolbar">
          <button class="btn ghost icon sm" title="新对话" aria-label="新对话" @click="newChat">
            <StudyIcon name="plus" :size="18" />
          </button>
          <button
            class="btn ghost icon sm"
            :class="{ on: view === 'history' }"
            title="历史对话"
            aria-label="历史对话"
            :aria-pressed="view === 'history'"
            @click="view = view === 'history' ? 'chat' : 'history'"
          >
            <StudyIcon name="history" :size="18" />
          </button>
          <button class="btn ghost icon sm" aria-label="关闭 AI 助手" @click="closeAi">
            <StudyIcon name="close" :size="18" />
          </button>
        </div>
      </header>

      <section v-if="view === 'history'" class="history">
        <p v-if="!store.conversations.length" class="muted small pad">还没有对话记录。</p>
        <div
          v-for="c in store.conversations"
          :key="c.id"
          class="history-row"
          :class="{ current: c.id === chatId }"
        >
          <button class="open" @click="openChat(c.id)">
            <b class="ellipsis">{{ c.title }}</b>
            <small>{{ time(c.updatedAt) }} · {{ c.messages.length }} 条</small>
          </button>
          <button
            class="btn ghost icon sm"
            :aria-label="'删除对话 ' + c.title"
            @click="removeChat(c.id, c.title)"
          >
            <StudyIcon name="trash" :size="16" />
          </button>
        </div>
      </section>

      <template v-else>
        <div ref="scroller" class="scroll">
          <div v-if="status === 'off'" class="connect">
            <span class="empty-icon"><StudyIcon name="key" :size="24" /></span>
            <h3>连接你自己的 AI</h3>
            <p>
              选择 DeepSeek、通义千问、Kimi 等任意服务，填入在服务商控制台申请的 API
              Key。密钥只保存在这台电脑的浏览器里。
            </p>
            <button class="btn primary" @click="goConnect">去连接</button>
            <button class="link-btn" @click="useMock">先用体验模式看看效果</button>
          </div>

          <div v-else-if="!conversation?.messages.length && !partial" class="welcome">
            <p v-if="contextTitle" class="muted small">我能看到：{{ contextTitle }}</p>
            <h3>{{ contextTitle ? '想对这部分内容做什么？' : '有什么学习上的问题？' }}</h3>
            <div v-if="quick.length" class="quick-grid">
              <button
                v-for="t in quick"
                :key="t"
                class="quick"
                :disabled="busy"
                @click="runQuick(t)"
              >
                <StudyIcon name="bolt" :size="16" />
                {{ taskNames[t] }}
              </button>
            </div>
            <p v-else class="muted small">
              试试：「用一个生活中的例子解释时间复杂度」「帮我列一个期末复习计划」。
            </p>
          </div>

          <div v-if="conversation" class="messages">
            <article
              v-for="(m, i) in conversation.messages"
              :key="m.id"
              class="msg"
              :class="m.role"
            >
              <div v-if="m.role === 'user'" class="bubble">{{ m.content }}</div>
              <template v-else>
                <div class="answer md" v-html="render(m.content)" />
                <div class="msg-actions">
                  <button class="btn ghost sm" @click="copy(m.content)">
                    <StudyIcon name="copy" :size="14" />
                    复制
                  </button>
                  <button
                    v-if="i === conversation.messages.length - 1 && !busy"
                    class="btn ghost sm"
                    @click="regenerate"
                  >
                    <StudyIcon name="refresh" :size="14" />
                    重新生成
                  </button>
                </div>
              </template>
            </article>
          </div>
          <article v-if="busy" class="msg assistant">
            <div v-if="partial" class="answer md streaming" v-html="render(partial)" />
            <div v-else class="thinking">
              <i />
              <i />
              <i />
              <span>{{ progress || '正在思考' }}</span>
            </div>
          </article>
          <div v-if="error" class="error-box" role="alert">
            <StudyIcon name="alert" :size="17" />
            <span>{{ error }}</span>
            <button v-if="status !== 'off' && error !== '已停止。'" class="btn sm" @click="retry">
              重试
            </button>
            <button v-else-if="status === 'off'" class="btn sm" @click="goConnect">去连接</button>
          </div>
          <ConfirmPreview
            v-if="draft"
            :draft="draft"
            :payload="payload"
            @done="draft = undefined"
          />
        </div>

        <footer class="composer-area">
          <div v-if="contexts.length" class="context">
            <div class="context-head">
              <span class="small muted">附带材料</span>
              <button class="link-btn small" @click="showSource = !showSource">
                {{ showSource ? '收起原文' : '查看原文' }}
              </button>
            </div>
            <div class="toolbar">
              <label
                v-for="(c, i) in contexts"
                :key="i"
                class="chip ctx"
                :class="{ active: selected[i] }"
              >
                <input v-model="selected[i]" type="checkbox" class="sr-only" :disabled="busy" />
                <StudyIcon :name="selected[i] ? 'check' : 'plus'" :size="13" />
                {{ c.label }} · {{ c.text.length }} 字
              </label>
              <label v-if="payload.readPages" class="chip ctx" :class="{ active: includeDeck }">
                <input v-model="includeDeck" type="checkbox" class="sr-only" :disabled="busy" />
                <StudyIcon :name="includeDeck ? 'check' : 'plus'" :size="13" />
                总结时阅读整份课件
              </label>
            </div>
            <div v-if="showSource" class="source">
              <p v-for="(c, i) in contexts" :key="i">
                <b>{{ c.label }}</b>
                {{ '\n' + c.text }}
              </p>
            </div>
            <div v-if="quick.length && conversation?.messages.length" class="toolbar quick-row">
              <button
                v-for="t in quick"
                :key="t"
                class="chip"
                :disabled="busy"
                @click="runQuick(t)"
              >
                {{ taskNames[t] }}
              </button>
            </div>
          </div>
          <form class="composer" @submit.prevent="submit()">
            <label class="sr-only" for="ai-question">你的问题</label>
            <textarea
              id="ai-question"
              ref="composer"
              v-model="question"
              rows="1"
              :disabled="status === 'off'"
              :placeholder="
                status === 'off' ? '连接 AI 后即可提问' : '输入问题，Enter 发送，Shift + Enter 换行'
              "
              @keydown="keydown"
              @input="autosize"
            />
            <button
              v-if="busy"
              type="button"
              class="btn icon stop"
              aria-label="停止生成"
              @click="cancel"
            >
              <StudyIcon name="stop" :size="16" />
            </button>
            <button
              v-else
              class="btn primary icon"
              :disabled="status === 'off' || !question.trim()"
              aria-label="发送"
            >
              <StudyIcon name="send" :size="17" />
            </button>
          </form>
        </footer>
      </template>
    </aside>
  </Transition>
</template>
<style scoped>
.ai-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  width: min(440px, 100vw);
  display: flex;
  flex-direction: column;
  background: var(--glass-strong);
  backdrop-filter: blur(22px) saturate(1.5);
  border-left: 1px solid var(--line);
  box-shadow: var(--shadow-3);
}
.drawer-enter-active,
.drawer-leave-active {
  transition: transform 0.24s var(--ease);
}
.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(100%);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: var(--topbar-h);
  padding: 0 0.75rem 0 1rem;
  border-bottom: 1px solid var(--line);
  background: linear-gradient(110deg, var(--tone-ai-soft), transparent 75%);
}
.title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  color: var(--pine);
}
.title h2 {
  color: var(--ink);
  white-space: nowrap;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 11rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: var(--surface-3);
  color: var(--ink-2);
  font-size: 0.76rem;
  text-decoration: none !important;
}
.status i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--line-strong);
  flex-shrink: 0;
}
.status.verified i {
  background: var(--success);
}
.status.ready i {
  background: var(--warning);
}
.status.mock i {
  background: var(--marker);
}
.btn.on {
  background: var(--pine-soft);
  color: var(--pine-ink);
}
.scroll {
  flex: 1;
  overflow: auto;
  padding: 1rem;
  display: grid;
  align-content: start;
  gap: 0.9rem;
  overscroll-behavior: contain;
}
.history {
  flex: 1;
  overflow: auto;
  padding: 0.5rem;
}
.pad {
  padding: 1rem;
}
.history-row {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  border-radius: var(--r-md);
}
.history-row:hover,
.history-row.current {
  background: var(--surface-2);
}
.history-row .open {
  flex: 1;
  min-width: 0;
  display: grid;
  text-align: left;
  border: 0;
  background: transparent;
  padding: 0.6rem 0.7rem;
}
.history-row small {
  color: var(--muted);
  font-size: 0.76rem;
}
.connect,
.welcome {
  display: grid;
  gap: 0.65rem;
  justify-items: start;
  padding: 1.25rem;
  border-radius: var(--r-lg);
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.connect {
  justify-items: center;
  text-align: center;
  margin-top: 1rem;
}
.connect p {
  color: var(--ink-2);
  font-size: 0.9rem;
}
.welcome h3 {
  font-size: 1.05rem;
}
.quick-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  width: 100%;
}
.quick {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 0.7rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  text-align: left;
  font-weight: 600;
  font-size: 0.88rem;
}
.quick:hover {
  border-color: var(--pine);
  color: var(--pine-ink);
  transform: translateY(-1px);
}
.quick svg {
  color: var(--pine);
}
.messages {
  display: grid;
  gap: 0.9rem;
}
.msg.user {
  display: flex;
  justify-content: flex-end;
}
.bubble {
  max-width: 85%;
  padding: 0.55rem 0.85rem;
  border-radius: 16px 16px 4px 16px;
  background: var(--grad-pine);
  box-shadow: var(--glow-pine);
  color: var(--on-pine);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 0.93rem;
}
.answer {
  font-size: 0.93rem;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.streaming::after {
  content: '';
  display: inline-block;
  width: 7px;
  height: 1em;
  margin-left: 2px;
  vertical-align: -0.15em;
  background: var(--pine);
  animation: blink 1s steps(2) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.msg-actions {
  display: flex;
  gap: 0.25rem;
  margin-top: 0.2rem;
  opacity: 0.75;
}
.msg-actions .btn {
  min-height: 28px;
  font-weight: 500;
  color: var(--muted);
}
.thinking {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  font-size: 0.85rem;
}
.thinking i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pine);
  animation: bounce 1.2s infinite;
}
.thinking i:nth-child(2) {
  animation-delay: 0.15s;
}
.thinking i:nth-child(3) {
  animation-delay: 0.3s;
}
.thinking span {
  margin-left: 6px;
}
@keyframes bounce {
  40% {
    transform: translateY(-4px);
    opacity: 0.5;
  }
}
.error-box {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.7rem 0.8rem;
  border-radius: var(--r-md);
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 0.88rem;
}
.error-box span {
  flex: 1;
}
.composer-area {
  border-top: 1px solid var(--line);
  padding: 0.7rem 0.8rem max(0.8rem, env(safe-area-inset-bottom));
  display: grid;
  gap: 0.6rem;
  background: var(--surface);
}
.context {
  display: grid;
  gap: 0.4rem;
}
.context-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ctx {
  cursor: pointer;
  font-size: 0.78rem;
  min-height: 28px;
  color: var(--muted);
}
.ctx:has(:focus-visible) {
  outline: 2px solid var(--pine);
}
.source {
  max-height: 10rem;
  overflow: auto;
  padding: 0.6rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
  font-size: 0.8rem;
  white-space: pre-wrap;
  color: var(--ink-2);
}
.source p + p {
  margin-top: 0.6rem;
}
.quick-row .chip {
  min-height: 28px;
  font-size: 0.8rem;
}
.composer {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
}
.composer textarea {
  min-height: 42px;
  max-height: 180px;
  resize: none;
  border-radius: 12px;
}
.composer .btn.icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
}
.stop {
  color: var(--danger);
}
.md :deep(p) {
  margin: 0.35em 0;
}
.md :deep(ul),
.md :deep(ol) {
  padding-left: 1.3em;
  margin: 0.4em 0;
}
.md :deep(h1),
.md :deep(h2),
.md :deep(h3) {
  font-size: 1rem;
  margin: 0.7em 0 0.3em;
}
.md :deep(code) {
  padding: 0.05em 0.35em;
  border-radius: 5px;
  background: var(--surface-3);
  font-size: 0.88em;
}
.md :deep(pre.code) {
  margin: 0.5em 0;
  padding: 0.75rem 0.85rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
  border: 1px solid var(--line);
  overflow: auto;
  font-size: 0.84rem;
}
.md :deep(pre.code code) {
  padding: 0;
  background: none;
}
.md :deep(table) {
  border-collapse: collapse;
  font-size: 0.86rem;
}
.md :deep(th),
.md :deep(td) {
  border: 1px solid var(--line);
  padding: 0.25rem 0.5rem;
}
.md :deep(blockquote) {
  margin: 0.4em 0;
  padding-left: 0.8em;
  border-left: 3px solid var(--line-strong);
  color: var(--ink-2);
}
@media (max-width: 639px) {
  .ai-drawer {
    width: 100vw;
    border-left: 0;
  }
}
</style>
