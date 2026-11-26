<!-- 弹出菜单：点外面、按 Esc 或选中一项后关闭。触发按钮由使用方通过 trigger 插槽提供。 -->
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

function outside(event: PointerEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
function key(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.stopPropagation()
    open.value = false
    ;(root.value?.querySelector('[aria-haspopup]') as HTMLElement | null)?.focus()
  }
}
watch(open, (value) => {
  if (value) document.addEventListener('pointerdown', outside, true)
  else document.removeEventListener('pointerdown', outside, true)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside, true))
function toggle() {
  open.value = !open.value
}
function close() {
  open.value = false
}
defineExpose({ close })
</script>
<template>
  <div ref="root" class="pop" @keydown="key">
    <slot name="trigger" :open="open" :toggle="toggle" />
    <div
      v-if="open"
      class="menu"
      :class="[props.align, { up: props.up }]"
      :style="{ width: props.width }"
      @click="($event.target as HTMLElement).closest('[data-keep]') ? null : close()"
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
