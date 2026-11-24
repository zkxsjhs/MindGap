<!-- 所有入口复用一个可取消的对话窗口，材料由学生逐项勾选。 -->
<script setup lang="ts">
import { computed, ref, onBeforeUnmount, watch } from 'vue'
import BaseModal from '../base/BaseModal.vue'
import ConfirmPreview from './ConfirmPreview.vue'
import { useSettingsStore } from '../../stores/settings'
import { useAiStore } from '../../stores/ai'
import { buildContext, type AiPayload } from '../../core/ai-context'
import { taskNames, prompt, type Task, type Message } from '../../ai/prompts'
import { getProvider } from '../../ai/provider'
import { execute, writesSource, type Draft } from '../../ai/execute'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
const props = defineProps<{ kind: string; payload: AiPayload; initial: Task }>()
const emit = defineEmits<{ close: [] }>()
const settings = useSettingsStore(),
  store = useAiStore()
const task = ref<Task>(props.initial),
  question = ref(''),
  chatId = ref(''),
  error = ref(''),
  partial = ref(''),
  progress = ref('')
const draft = ref<Draft>(),
  busy = ref(false),
  includeDeck = ref(true)
const contexts = buildContext(props.kind, props.payload)
if (props.kind === 'schedule') contexts.push({ label: '原始课表', text: props.payload.text ?? '' })
const selected = ref(contexts.map(() => true))
const groups: Record<string, Task[]> = {
  slide: ['explainSlide', 'slideToNote', 'askDeck', 'summarizeDeck'],
  note: ['summarizeNote', 'polishNote', 'outlineNote', 'quizFromNote'],
  code: ['explainCode', 'commentCode', 'reviewCode', 'analyzeComplexity'],
  schedule: ['parseTimetable'],
}
const actions = computed(() => [...(groups[props.kind] ?? []), 'chat'] as Task[])
const conversation = computed(() => store.conversations.find((c) => c.id === chatId.value))
const md = new MarkdownIt({ html: false })
function render(text: string) {
  return DOMPurify.sanitize(md.render(text))
}
let controller: AbortController | undefined
watch(task, () => {
  error.value = ''
  draft.value = undefined
})
function cancel() {
  controller?.abort()
}
onBeforeUnmount(cancel)
function messages(q: string, materials: string[]): Message[] {
  const [system, last] = prompt(task.value, q, materials, settings.ai.prefs)
  const history: Message[] =
    task.value === 'chat'
      ? (conversation.value?.messages ?? []).slice(-8).map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content.slice(0, 4000),
        }))
      : []
  return [system, ...history, last]
}
async function submit() {
  if (busy.value) return
  const questionText = question.value.trim() || (task.value !== 'chat' ? taskNames[task.value] : '')
  if (!questionText) {
    error.value = '请先输入问题。'
    return
  }
  busy.value = true
  error.value = ''
  partial.value = ''
  draft.value = undefined
  progress.value = ''
  controller = new AbortController()
  const signal = controller.signal,
    provider = getProvider(settings.ai, settings.simulateError)
  const materials = contexts.filter((_, i) => selected.value[i]).map((c) => c.text)
  const request = {
    task: task.value,
    messages: messages(questionText, materials),
    signal,
    language: props.payload.language,
  }
  try {
    if (writesSource(task.value) && !selected.value[0])
      throw new Error('请勾选原文，再生成可写入的草稿。')
    const { answer, draft: proposal } = await execute(provider, request, {
      payload: props.payload,
      prefs: settings.ai.prefs,
      question: questionText,
      includeDeck: includeDeck.value,
      onToken: (token) => {
        partial.value += token
      },
      onProgress: (n) => {
        progress.value = '已总结 ' + n + ' 个文本块'
      },
    })
    draft.value = proposal
    signal.throwIfAborted()
    if (!chatId.value) chatId.value = store.create(questionText)
    store.append(chatId.value, 'user', questionText)
    store.append(chatId.value, 'assistant', answer)
    question.value = ''
  } catch (cause) {
    error.value = signal.aborted
      ? '已取消，本次请求结束。'
      : cause instanceof Error
        ? cause.message
        : '请求失败，请重试。'
  } finally {
    busy.value = false
    partial.value = ''
    progress.value = ''
  }
}
</script>
<template>
  <BaseModal title="AI 学习助手" @close="emit('close')">
    <div class="stack ai-panel">
      <div class="toolbar">
        <span class="pill">{{ settings.ai.useMock ? '本机 Mock' : '在线模型' }}</span>
        <label>
          对话
          <select v-model="chatId" :disabled="busy || !!draft">
            <option value="">新对话</option>
            <option v-for="c in store.conversations" :key="c.id" :value="c.id">
              {{ c.title }}
            </option>
          </select>
        </label>
      </div>
      <div v-if="conversation" class="messages">
        <article v-for="m in conversation.messages" :key="m.id">
          <b>{{ m.role === 'user' ? '我' : '知台助手' }}</b>
          <div v-html="render(m.content)" />
        </article>
      </div>
      <label>
        学习任务
        <select v-model="task" :disabled="busy">
          <option v-for="t in actions" :key="t" :value="t">{{ taskNames[t] }}</option>
        </select>
      </label>
      <fieldset v-if="contexts.length">
        <legend>附带材料</legend>
        <label v-for="(c, i) in contexts" :key="i" class="check">
          <input v-model="selected[i]" :disabled="busy" type="checkbox" />
          {{ c.label }} · {{ c.text.length }} 字
        </label>
        <details>
          <summary>查看材料原文</summary>
          <p v-for="(c, i) in contexts" :key="i" class="excerpt">{{ c.text }}</p>
        </details>
      </fieldset>
      <label v-if="task === 'summarizeDeck' && payload.readPages" class="check">
        <input v-model="includeDeck" type="checkbox" :disabled="busy" />
        附带整份课件文字并分块总结
      </label>
      <form class="stack" @submit.prevent="submit">
        <label>
          你的问题
          <textarea
            v-model="question"
            :disabled="busy"
            rows="2"
            :placeholder="
              task === 'chat' ? '输入想讨论的问题' : taskNames[task] + '，可补充具体要求'
            "
          />
        </label>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="toolbar">
          <button class="btn primary" :disabled="busy || !!draft">
            {{ busy ? '正在生成…' : error ? '重试' : '发送' }}
          </button>
          <button v-if="busy" type="button" class="btn" @click="cancel">取消请求</button>
          <span role="status">{{ progress }}</span>
        </div>
      </form>
      <p v-if="partial" class="excerpt">{{ partial }}</p>
      <ConfirmPreview v-if="draft" :draft="draft" :payload="payload" @done="draft = undefined" />
    </div>
  </BaseModal>
</template>
<style scoped>
.messages {
  max-height: 32vh;
  overflow: auto;
  display: grid;
  gap: 0.65rem;
}
.messages article,
.draft {
  padding: 1rem;
  background: #edf2ed;
  border-radius: 10px;
}
.messages article:nth-child(odd) {
  background: #f6f2e9;
}
.messages p {
  margin: 0.3em 0;
}
.excerpt {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: 12rem;
  overflow: auto;
}
fieldset {
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.ai-panel :deep(pre) {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
