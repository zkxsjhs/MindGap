<!-- 所有导航图标采用同一组原创线条，文字标签说明链接的用途。 -->
<script setup lang="ts">
defineProps<{ name: string; size?: number }>()
const paths: Record<string, string> = {
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
  schedule: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  library: 'M3 5q5-2 9 2 4-4 9-2v14q-5-2-9 2-4-4-9-2z M12 7v14',
  notes: 'M5 3h13l2 2v16H5z M8 9h9 M8 13h9 M8 17h6',
  snippets: 'm8 7-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
  focus: 'M12 6a8 8 0 1 0 .01 0 M9 2h6 M12 10v4l3 1',
  settings: 'M4 7h9m4 0h3 M4 17h3m4 0h9 M13 4h4v6h-4z M7 14h4v6H7z',
  ai: 'm12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  play: 'm7 4 13 8-13 8z',
  pause: 'M8 5v14 M16 5v14',
  clock: 'M12 3a9 9 0 1 0 .01 0 M12 7v6l4 2',
  plus: 'M12 4v16M4 12h16',
  pin: 'M12 21s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z',
}
</script>
<template>
  <svg
    :width="size || 20"
    :height="size || 20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
