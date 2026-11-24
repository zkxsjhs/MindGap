<!-- 模型服务、连接模式和学习偏好在本机填写，显式保存后生效。 -->
<script setup lang="ts">
import { ref, computed, toRaw } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { toast } from '../services/toast'
import { endpoint, proxyError } from '../ai/endpoint'
const proxyTarget: string = import.meta.env.STUDY_PROXY_TARGET
const store = useSettingsStore(),
  form = ref(structuredClone(toRaw(store.ai))),
  fail = ref(store.simulateError)
const presets: Record<string, string> = {
  DeepSeek: 'https://api.deepseek.com',
  通义千问: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  智谱: 'https://open.bigmodel.cn/api/paas/v4',
  Kimi: 'https://api.moonshot.cn/v1',
  硅基流动: 'https://api.siliconflow.cn/v1',
  自定义: '',
}
const touched = ref(false)
function preset() {
  form.value.baseUrl = presets[form.value.preset] ?? ''
  form.value.model = ''
  form.value.apiKey = ''
}
const invalid = computed(() => {
  if (form.value.useMock) return ''
  if (!form.value.model.trim()) return '请填写服务控制台中的模型名。'
  if (!form.value.apiKey.trim()) return '请填写此服务的 API Key。'
  if (!endpoint(form.value.baseUrl)) return 'Base URL 需要填写没有查询参数的 HTTPS 接口地址。'
  if (form.value.connectMode === 'devProxy') return proxyError(form.value.baseUrl, proxyTarget)
  return ''
})
function save() {
  touched.value = true
  if (invalid.value) return
  store.ai = structuredClone(toRaw(form.value))
  store.simulateError = fail.value
  toast('学习设置已保存')
}
</script>
<template>
  <main class="page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">个人偏好</p>
        <h1>设置</h1>
      </div>
    </header>
    <form class="panel stack settings" @submit.prevent="save" @input="touched = true">
      <h2>AI 服务</h2>
      <label class="check">
        <input v-model="form.useMock" type="checkbox" />
        使用离线 Mock 模式
      </label>
      <label v-if="form.useMock" class="check">
        <input v-model="fail" type="checkbox" />
        模拟 AI 出错
      </label>
      <template v-else>
        <label>
          服务预设
          <select v-model="form.preset" @change="preset">
            <option v-for="(_, name) in presets" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          Base URL
          <input v-model.trim="form.baseUrl" type="url" required />
        </label>
        <label>
          模型名称
          <input v-model.trim="form.model" required />
        </label>
        <label>
          API Key
          <input v-model.trim="form.apiKey" type="password" autocomplete="off" required />
        </label>
        <p class="muted">Key 保存在当前浏览器。VITE_ 变量会进入公开构建产物，请在这里输入密钥。</p>
        <label>
          连接方式
          <select v-model="form.connectMode">
            <option value="direct">直接连接</option>
            <option value="devProxy">本地开发代理</option>
          </select>
        </label>
        <label>
          采样温度
          <input
            v-model.number="form.temperature"
            required
            type="number"
            min="0"
            max="2"
            step="0.1"
          />
        </label>
      </template>
      <p v-if="!form.useMock && form.connectMode === 'devProxy'" class="muted">
        实际代理目标 · {{ proxyTarget || '尚未配置，请检查 .env.local' }}
      </p>
      <h2>学习偏好</h2>
      <div class="grid">
        <label>
          年级
          <input v-model="form.prefs.grade" />
        </label>
        <label>
          专业
          <input v-model="form.prefs.major" />
        </label>
      </div>
      <label>
        讲解风格
        <select v-model="form.prefs.style">
          <option value="concise">简明</option>
          <option value="detailed">详细</option>
          <option value="examples">多举例</option>
        </select>
      </label>
      <label class="check">
        <input v-model="form.prefs.guided" type="checkbox" />
        引导式学习，遇到作业题先给思路
      </label>
      <p v-if="touched && invalid" role="alert">{{ invalid }}</p>
      <button class="btn primary">保存设置</button>
    </form>
  </main>
</template>
<style scoped>
.settings {
  max-width: 46rem;
}
.settings h2:not(:first-child) {
  border-top: 1px solid var(--line);
  padding-top: 1.4rem;
}
</style>
