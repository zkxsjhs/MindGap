// AI 配置保存在当前浏览器，密钥只在实际请求时用于授权。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'
export const useSettingsStore = defineStore('settings', {
  state: () => ({ ai: structuredClone(seed.aiSettings), simulateError: false }),
})
