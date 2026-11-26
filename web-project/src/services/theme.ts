// 外观：跟随系统、浅色或深色。写在 <html data-theme> 上，样式只读取 CSS 变量。
import { watch } from 'vue'
import { useSettingsStore } from '../stores/settings'

export const themeNames: Record<string, string> = {
  system: '跟随系统',
  light: '浅色',
  dark: '深色',
}

export function applyTheme(preference: string) {
  const dark =
    preference === 'dark' ||
    (preference === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

export function setupTheme() {
  const settings = useSettingsStore()
  watch(() => settings.theme, applyTheme, { immediate: true })
  window
    .matchMedia?.('(prefers-color-scheme: dark)')
    .addEventListener?.('change', () => applyTheme(settings.theme))
}

export function cycleTheme() {
  const settings = useSettingsStore()
  const order = ['system', 'light', 'dark']
  settings.theme = order[(order.indexOf(settings.theme) + 1) % order.length]
  return themeNames[settings.theme]
}
