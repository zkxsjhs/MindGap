// AI 配置保存在当前浏览器，密钥只在实际请求时用于授权。外观偏好也在这里。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    ai: structuredClone(seed.aiSettings),
    simulateError: false,
    // system：跟随系统；light / dark：固定
    theme: 'system',
    // 首页的「开始使用」引导是否已被关闭
    guideDismissed: false,
  }),
})
