<!-- 连接 AI：选择服务商 → 填密钥和模型 → 测试连接 → 保存。每个服务商的配置分开保存，切换时不会丢。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, toRaw, watch } from 'vue'
import { useSettingsStore } from '../../../shell/stores/settings'
import { providers, findProvider } from '../../ai/providers'
import { endpoint, isLocalUrl, normalizeBaseUrl } from '../../ai/endpoint'
import {
  localProxyAvailable,
  testConnection,
  listModels,
  validateConfig,
  type ConnectionResult,
} from '../../ai/openaiCompatible'
import { aiStatus, aiLabel } from '../../ai/provider'
import type { AiProfile, AiSettings } from '../../../shell/types/models'
import { toast } from '../../../shell/services/toast'
import { confirmDialog } from '../../../shell/services/confirm'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const store = useSettingsStore()
const ai = computed(() => store.ai)
const draft = reactive<AiProfile & { connectMode: string; temperature: number }>({
  preset: ai.value.preset,
  baseUrl: ai.value.baseUrl,
  model: ai.value.model || findProvider(ai.value.preset).models[0] || '',
  apiKey: ai.value.apiKey,
  connectMode: ai.value.connectMode,
  temperature: ai.value.temperature,
})
// 本页内暂存各服务商的草稿，切回来时还原
const drafts = new Map<string, AiProfile>(ai.value.profiles.map((p) => [p.preset, { ...p }]))
const showKey = ref(false)
const touched = ref(false)
const testing = ref(false)
const tested = ref<ConnectionResult>()
const testError = ref('')
const models = ref<string[]>([])
const loadingModels = ref(false)
const modelsError = ref('')
const proxy = ref<boolean>()
const advanced = ref(false)
let controller: AbortController | undefined

const provider = computed(() => findProvider(draft.preset))
const status = computed(() => aiStatus(ai.value))
const candidate = computed<AiSettings>(() => ({
  ...structuredClone(toRaw(ai.value)),
  useMock: false,
  preset: draft.preset,
  baseUrl: normalizeBaseUrl(draft.baseUrl),
  model: draft.model.trim(),
  apiKey: draft.apiKey.trim(),
  connectMode: draft.connectMode,
  temperature: draft.temperature,
}))
const invalid = computed(() => validateConfig(candidate.value))
const urlError = computed(() =>
  draft.baseUrl && !endpoint(normalizeBaseUrl(draft.baseUrl))
    ? '地址需要以 https:// 开头（本机模型可用 http://localhost）'
    : '',
)
const needsKey = computed(() => !isLocalUrl(draft.baseUrl))
const suggestions = computed(() => [...new Set([...models.value, ...provider.value.models])])
const changed = computed(
  () =>
    ai.value.useMock ||
    draft.preset !== ai.value.preset ||
    normalizeBaseUrl(draft.baseUrl) !== ai.value.baseUrl ||
    draft.model.trim() !== ai.value.model ||
    draft.apiKey.trim() !== ai.value.apiKey ||
    draft.connectMode !== ai.value.connectMode ||
    draft.temperature !== ai.value.temperature,
)
const tempLabel = computed(() =>
  draft.temperature <= 0.3 ? '严谨' : draft.temperature <= 0.9 ? '平衡' : '发散',
)

function pick(id: string) {
  if (id === draft.preset) return
  drafts.set(draft.preset, {
    preset: draft.preset,
    baseUrl: draft.baseUrl,
    model: draft.model,
    apiKey: draft.apiKey,
  })
  const target = findProvider(id)
  const saved = drafts.get(id)
  draft.preset = id
  draft.baseUrl = saved?.baseUrl || target.baseUrl
  draft.model = saved?.model || target.models[0] || ''
  draft.apiKey = saved?.apiKey || ''
  models.value = []
  modelsError.value = ''
  tested.value = undefined
  testError.value = ''
}
watch(
  () => [draft.baseUrl, draft.apiKey, draft.model, draft.connectMode],
  () => {
    tested.value = undefined
    testError.value = ''
  },
)

async function paste() {
  try {
    const text = (await navigator.clipboard.readText()).trim()
    if (text) draft.apiKey = text
  } catch {
    toast('浏览器没有允许读取剪贴板，请在输入框里按 Ctrl + V 粘贴')
  }
}
async function fetchModels() {
  loadingModels.value = true
  modelsError.value = ''
  controller?.abort()
  controller = new AbortController()
  try {
    models.value = await listModels(candidate.value, controller.signal)
    if (!models.value.length) modelsError.value = '服务没有返回模型列表，请手动填写。'
  } catch (error) {
    modelsError.value =
      (error instanceof Error ? error.message : '获取失败') + '。可以直接手动填写模型名称。'
  } finally {
    loadingModels.value = false
  }
}
async function test() {
  touched.value = true
  if (invalid.value) return
  testing.value = true
  tested.value = undefined
  testError.value = ''
  controller?.abort()
  controller = new AbortController()
  try {
    tested.value = await testConnection(candidate.value, controller.signal)
  } catch (error) {
    testError.value = error instanceof Error ? error.message : '连接失败，请检查各项设置。'
  } finally {
    testing.value = false
  }
}
function save() {
  touched.value = true
  if (invalid.value) return
  const next = candidate.value
  const profile: AiProfile = {
    preset: next.preset,
    baseUrl: next.baseUrl,
    model: next.model,
    apiKey: next.apiKey,
  }
  const profiles = ai.value.profiles.filter((p) => p.preset !== next.preset)
  const sameAsVerified =
    ai.value.verifiedAt > 0 &&
    ai.value.baseUrl === next.baseUrl &&
    ai.value.model === next.model &&
    ai.value.apiKey === next.apiKey
  store.ai = {
    ...next,
    profiles: [...profiles, profile],
    verifiedAt: tested.value ? Date.now() : sameAsVerified ? ai.value.verifiedAt : 0,
  }
  draft.baseUrl = next.baseUrl
  toast(tested.value ? '已连接 ' + aiLabel(store.ai) : '已保存。建议点「测试连接」确认可用', {
    tone: 'success',
  })
}
async function saveAndTest() {
  await test()
  if (tested.value) save()
}
async function clearKey() {
  if (
    !(await confirmDialog({
      title: '清除 ' + provider.value.name + ' 的密钥？',
      message: '清除后需要重新填写 API Key 才能使用这个服务。',
      confirmText: '清除密钥',
      danger: true,
    }))
  )
    return
  draft.apiKey = ''
  drafts.delete(draft.preset)
  const profiles = ai.value.profiles.filter((p) => p.preset !== draft.preset)
  store.ai = {
    ...structuredClone(toRaw(ai.value)),
    profiles,
    ...(ai.value.preset === draft.preset ? { apiKey: '', verifiedAt: 0 } : {}),
  }
  toast('密钥已清除')
}
function toggleMock(on: boolean) {
  store.ai.useMock = on
  if (!on) store.simulateError = false
  toast(on ? '已开启体验模式，AI 回复为固定示例' : '已关闭体验模式', {
    tone: on ? 'info' : 'success',
  })
}
onMounted(async () => {
  proxy.value = await localProxyAvailable()
})
onBeforeUnmount(() => controller?.abort())
</script>
<template>
  <div class="connect stack">
    <div class="state" :class="status">
      <StudyIcon
        :name="status === 'off' ? 'key' : status === 'mock' ? 'info' : 'check'"
        :size="20"
      />
      <div>
        <b v-if="status === 'off'">还没有连接 AI</b>
        <b v-else-if="status === 'mock'">正在使用体验模式</b>
        <b v-else>{{ aiLabel(ai) }}</b>
        <p class="small">
          <template v-if="status === 'off'">
            选择一个服务商，填入你自己的 API Key，AI 讲解、总结、出题等功能就可以使用了。
          </template>
          <template v-else-if="status === 'mock'">
            回复是本机的固定示例，不联网。连接真实服务后关闭体验模式即可。
          </template>
          <template v-else-if="status === 'verified'">连接正常，最近一次测试通过。</template>
          <template v-else>已填写，但还没有测试过。</template>
        </p>
      </div>
    </div>

    <fieldset class="providers">
      <legend class="field-label">1. 选择服务商</legend>
      <button
        v-for="item in providers"
        :key="item.id"
        type="button"
        class="provider"
        :aria-pressed="draft.preset === item.id"
        @click="pick(item.id)"
      >
        <b>{{ item.name }}</b>
        <small v-if="ai.profiles.some((p) => p.preset === item.id && (p.apiKey || item.local))">
          已保存
        </small>
      </button>
    </fieldset>

    <form class="stack" novalidate @submit.prevent="saveAndTest">
      <p class="field-label">2. 填写连接信息</p>
      <label class="field">
        <span>API Key{{ needsKey ? '' : '（本机模型可不填）' }}</span>
        <div class="key-row">
          <input
            v-model.trim="draft.apiKey"
            :type="showKey ? 'text' : 'password'"
            autocomplete="off"
            spellcheck="false"
            :placeholder="needsKey ? '粘贴从服务商控制台复制的密钥，通常以 sk- 开头' : '不需要'"
            :aria-invalid="touched && needsKey && !draft.apiKey"
          />
          <button
            type="button"
            class="btn icon"
            :aria-label="showKey ? '隐藏密钥' : '显示密钥'"
            @click="showKey = !showKey"
          >
            <StudyIcon :name="showKey ? 'eye-off' : 'eye'" :size="18" />
          </button>
          <button type="button" class="btn" @click="paste">粘贴</button>
        </div>
        <span class="hint">
          在哪里获取：{{ provider.keyHint }}。密钥只保存在这台电脑的浏览器中。
        </span>
      </label>

      <label class="field">
        <span>模型名称</span>
        <div class="key-row">
          <input
            v-model.trim="draft.model"
            list="ai-model-list"
            spellcheck="false"
            placeholder="例如 deepseek-chat"
            :aria-invalid="touched && !draft.model"
          />
          <button
            type="button"
            class="btn"
            :disabled="loadingModels || !!urlError"
            @click="fetchModels"
          >
            {{ loadingModels ? '获取中…' : '获取模型列表' }}
          </button>
        </div>
        <datalist id="ai-model-list">
          <option v-for="m in suggestions" :key="m" :value="m" />
        </datalist>
        <div v-if="suggestions.length" class="toolbar models">
          <button
            v-for="m in suggestions.slice(0, 12)"
            :key="m"
            type="button"
            class="chip"
            :aria-pressed="draft.model === m"
            @click="draft.model = m"
          >
            {{ m }}
          </button>
        </div>
        <span v-if="modelsError" class="hint">{{ modelsError }}</span>
        <span v-else class="hint">常用示例仅供参考，以服务商控制台显示的名称为准。</span>
      </label>

      <label class="field">
        <span>服务地址（Base URL）</span>
        <input
          v-model.trim="draft.baseUrl"
          type="url"
          spellcheck="false"
          placeholder="https://…/v1"
          :aria-invalid="!!urlError"
        />
        <span v-if="urlError" class="error-text">{{ urlError }}</span>
        <span v-else class="hint">选择服务商后自动填好；接口路径 /chat/completions 不用写。</span>
      </label>

      <button
        type="button"
        class="link-btn adv"
        :aria-expanded="advanced"
        @click="advanced = !advanced"
      >
        <StudyIcon :name="advanced ? 'chevron-up' : 'chevron-down'" :size="16" />
        高级选项
      </button>
      <div v-if="advanced" class="stack tight advanced">
        <div class="field">
          <span>连接方式</span>
          <div class="seg" role="group" aria-label="连接方式">
            <button
              type="button"
              :aria-pressed="draft.connectMode === 'auto'"
              @click="draft.connectMode = 'auto'"
            >
              自动
            </button>
            <button
              type="button"
              :aria-pressed="draft.connectMode === 'local'"
              @click="draft.connectMode = 'local'"
            >
              本机转发
            </button>
            <button
              type="button"
              :aria-pressed="draft.connectMode === 'direct'"
              @click="draft.connectMode = 'direct'"
            >
              浏览器直连
            </button>
          </div>
          <span class="hint">
            很多服务不允许浏览器直接访问（跨域限制）。用「1-启动MindGap」或「2-开发模式」打开时，MindGap
            会在本机代为转发。
            <b v-if="proxy === true" class="ok">当前可以使用本机转发。</b>
            <b v-else-if="proxy === false" class="warn">当前打开方式没有本机转发，只能直连。</b>
          </span>
        </div>
        <label class="field">
          <span>回答风格：{{ tempLabel }}（温度 {{ draft.temperature.toFixed(1) }}）</span>
          <input v-model.number="draft.temperature" type="range" min="0" max="1.5" step="0.1" />
        </label>
      </div>

      <div v-if="tested" class="result ok" role="status">
        <StudyIcon name="check" :size="18" />
        连接成功，用时 {{ tested.ms }} 毫秒{{
          tested.route === 'local' ? '（经本机转发）' : ''
        }}。模型回复：「{{ tested.reply }}」
      </div>
      <div v-else-if="testError" class="result bad" role="alert">
        <StudyIcon name="alert" :size="18" />
        {{ testError }}
      </div>
      <p v-else-if="touched && invalid" role="alert">{{ invalid }}</p>

      <div class="toolbar">
        <button class="btn primary" :disabled="testing">
          {{ testing ? '正在测试…' : '测试并保存' }}
        </button>
        <button type="button" class="btn" :disabled="testing" @click="test">只测试</button>
        <button type="button" class="btn ghost" :disabled="!changed" @click="save">直接保存</button>
        <span class="spacer" />
        <button
          v-if="ai.profiles.some((p) => p.preset === draft.preset && p.apiKey)"
          type="button"
          class="btn ghost danger"
          @click="clearKey"
        >
          清除密钥
        </button>
      </div>
    </form>

    <hr class="divider" />
    <div class="mock">
      <label class="check">
        <input
          type="checkbox"
          :checked="ai.useMock"
          @change="toggleMock(($event.target as HTMLInputElement).checked)"
        />
        体验模式：不联网，AI 回复为固定示例，用于演示
      </label>
      <label v-if="ai.useMock" class="check small">
        <input v-model="store.simulateError" type="checkbox" />
        模拟出错（演示错误提示）
      </label>
    </div>
  </div>
</template>
<style scoped>
.state {
  display: flex;
  gap: 0.8rem;
  align-items: flex-start;
  padding: 0.9rem 1rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.state p {
  color: var(--muted);
  margin-top: 0.15rem;
}
.state.off svg {
  color: var(--muted);
}
.state.verified {
  background: var(--success-soft);
  border-color: transparent;
}
.state.verified svg {
  color: var(--success);
}
.state.ready {
  background: var(--warning-soft);
  border-color: transparent;
}
.state.ready svg {
  color: var(--warning);
}
.state.mock {
  background: var(--marker-soft);
  border-color: transparent;
}
.providers {
  border: 0;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.5rem;
}
.providers legend {
  margin-bottom: 0.5rem;
  padding: 0;
}
.provider {
  display: grid;
  gap: 0.1rem;
  text-align: left;
  padding: 0.65rem 0.8rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  min-height: 54px;
  align-content: center;
  transition:
    transform 0.2s var(--ease),
    border-color 0.2s;
}
.provider:hover {
  border-color: color-mix(in srgb, var(--pine) 40%, var(--line));
  transform: translateY(-1px);
}
.provider[aria-pressed='true'] {
  border-color: var(--pine);
  box-shadow:
    0 0 0 1px var(--pine),
    var(--glow-pine);
  background: linear-gradient(160deg, var(--pine-soft), var(--surface));
}
.provider small {
  color: var(--success);
  font-size: 0.74rem;
}
.key-row {
  display: flex;
  gap: 0.4rem;
}
.key-row input {
  flex: 1;
  font-family: var(--font-code);
  font-size: 0.88rem;
}
.models .chip {
  font-family: var(--font-code);
  font-size: 0.78rem;
  min-height: 26px;
}
.adv {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  justify-self: start;
}
.advanced {
  padding: 0.9rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
}
.ok {
  color: var(--success);
}
.warn {
  color: var(--warning);
}
.result {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  padding: 0.7rem 0.85rem;
  border-radius: var(--r-md);
  font-size: 0.9rem;
}
.result.ok {
  background: var(--success-soft);
  color: var(--success);
}
.result.bad {
  background: var(--danger-soft);
  color: var(--danger);
}
.mock {
  display: grid;
  gap: 0.5rem;
}
</style>
