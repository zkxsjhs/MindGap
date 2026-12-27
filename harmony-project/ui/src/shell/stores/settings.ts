// 当前书桌的外观和首页引导设置。
import { defineStore } from 'pinia'

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    // system：跟随系统；light / dark：固定
    theme: 'system',
    // 首页的「开始使用」引导是否已被关闭
    guideDismissed: false,
  }),
})
