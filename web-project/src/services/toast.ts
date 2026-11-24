// 全局状态提示供异步操作和存储层使用，同一条消息也能再次播报。
import { ref } from 'vue'
export const announcement = ref('')
let handle: ReturnType<typeof setTimeout> | undefined
export function toast(message: string) {
  clearTimeout(handle)
  announcement.value = message
  handle = setTimeout(() => {
    announcement.value = ''
  }, 4500)
}
