<!-- 弹出菜单：由 trigger 插槽提供按钮，支持键盘导航和焦点恢复。 -->
<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{ align?: 'left' | 'right'; width?: string; up?: boolean }>(),
  {
    align: 'right',
    width: '15rem',
    up: false,
  },
)
const open = ref(false)
const root = ref<HTMLElement>()
const menu = ref<HTMLElement>()
const popupRole = ref<'menu' | 'dialog'>('menu')
const dialogLabel = ref<string>()

function trigger() {
  return root.value?.querySelector<HTMLElement>('[aria-haspopup]')
}

function items() {
  return Array.from(
    menu.value?.querySelectorAll<HTMLElement>(
      '[role="menuitem"]:not(:disabled):not([aria-disabled="true"]):not([hidden])',
    ) ?? [],
  )
}

function outside(event: PointerEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
function key(event: KeyboardEvent) {
  if (!open.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    trigger()?.focus()
    return
  }
  if (popupRole.value !== 'menu') return
  const options = items()
  if (!options.length) return
  const current = options.findIndex((item) => item === document.activeElement)
  let next: number
  switch (event.key) {
    case 'ArrowDown':
      next = (current + 1) % options.length
      break
    case 'ArrowUp':
      next = current <= 0 ? options.length - 1 : current - 1
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = options.length - 1
      break
    default:
      return
  }
  event.preventDefault()
  event.stopPropagation()
  options[next]?.focus()
}
watch(open, (value) => {
  if (value) document.addEventListener('pointerdown', outside, true)
  else document.removeEventListener('pointerdown', outside, true)
})
watch(
  open,
  (value) => {
    if (!value || popupRole.value !== 'menu') return
    const options = items()
    for (const item of options) item.tabIndex = -1
    const first = options[0] ?? menu.value
    first?.focus()
  },
  { flush: 'post' },
)
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside, true))
function toggle() {
  const button = trigger()
  popupRole.value = button?.getAttribute('aria-haspopup') === 'dialog' ? 'dialog' : 'menu'
  dialogLabel.value = button?.getAttribute('aria-label') ?? button?.textContent?.trim()
  open.value = !open.value
}
function close() {
  open.value = false
}
function select(event: MouseEvent) {
  if (!(event.target instanceof Element) || event.target.closest('[data-keep]')) return
  if (menu.value?.contains(document.activeElement)) trigger()?.focus()
  close()
}
function leave(event: FocusEvent) {
  if (popupRole.value === 'menu' && event.relatedTarget instanceof Node) {
    if (!root.value?.contains(event.relatedTarget)) close()
  }
}
defineExpose({ close })
</script>
<template>
  <div ref="root" class="pop" @keydown="key" @focusout="leave">
    <slot name="trigger" :open="open" :toggle="toggle" />
    <div
      v-if="open"
      ref="menu"
      class="menu"
      :role="popupRole"
      :aria-label="popupRole === 'dialog' ? dialogLabel : undefined"
      :tabindex="popupRole === 'menu' ? -1 : undefined"
      :class="[props.align, { up: props.up }]"
      :style="{ width: props.width }"
      @click="select"
    >
      <slot :close="close" />
    </div>
  </div>
</template>
<style scoped>
.pop {
  position: relative;
  display: inline-flex;
}
</style>
