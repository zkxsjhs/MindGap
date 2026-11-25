// 常用的 OpenAI 兼容服务。模型名只是常见示例，以服务商控制台和「获取模型列表」的结果为准。
export interface ProviderPreset {
  id: string
  name: string
  baseUrl: string
  models: string[]
  // 在哪里申请密钥
  keyHint: string
  // 本机模型不需要密钥
  local?: boolean
}

export const providers: ProviderPreset[] = [
  {
    id: 'DeepSeek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    keyHint: 'DeepSeek 开放平台 → API keys',
  },
  {
    id: '通义千问',
    name: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-turbo', 'qwen-max'],
    keyHint: '阿里云百炼控制台 → API-KEY 管理',
  },
  {
    id: '智谱',
    name: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-flash', 'glm-4-air', 'glm-4-plus'],
    keyHint: '智谱开放平台 → API Keys',
  },
  {
    id: 'Kimi',
    name: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k'],
    keyHint: 'Moonshot 开放平台 → API Key 管理',
  },
  {
    id: '硅基流动',
    name: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-7B-Instruct'],
    keyHint: '硅基流动控制台 → API 密钥',
  },
  {
    id: 'OpenAI',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4.1-mini'],
    keyHint: 'OpenAI Platform → API keys',
  },
  {
    id: 'Ollama',
    name: '本机模型',
    baseUrl: 'http://localhost:11434/v1',
    models: ['qwen2.5:7b', 'llama3.1:8b'],
    keyHint: '在电脑上运行 Ollama 或 LM Studio 后即可使用，不需要密钥',
    local: true,
  },
  {
    id: '自定义',
    name: '其他服务',
    baseUrl: '',
    models: [],
    keyHint: '任何兼容 OpenAI 接口（/chat/completions）的服务都可以',
  },
]

export function findProvider(id: string): ProviderPreset {
  return providers.find((item) => item.id === id) ?? providers[providers.length - 1]
}
