<!-- 课件封面：第 1 页的缩略图；生成之前显示格式标识。 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { StudyFile } from '../../shell/types/models'
import { coverUrl } from '../services/covers'
import { useFilesStore } from '../stores/files'

const props = defineProps<{ file: StudyFile }>()
const files = useFilesStore()
const url = ref<string>()
const failed = ref(false)
onMounted(async () => {
  url.value = await coverUrl(props.file, (count) => {
    if (!props.file.pageCount) files.setPageCount(props.file.id, count)
  })
  failed.value = !url.value
})
</script>
<template>
  <div class="cover" :class="file.type">
    <img v-if="url" :src="url" alt="" loading="lazy" />
    <span v-else class="placeholder" :class="{ pulse: !failed }">
      {{ file.type === 'pdf' ? 'PDF' : 'PPTX' }}
    </span>
    <span class="type">{{ file.type === 'pdf' ? 'PDF' : 'PPT' }}</span>
  </div>
</template>
<style scoped>
.cover {
  position: relative;
  aspect-ratio: 4 / 3;
  display: grid;
  place-items: center;
  overflow: hidden;
  background:
    linear-gradient(var(--grid-line) 1px, transparent 1px) 0 0 / 100% 14px,
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px) 0 0 / 14px 100%,
    var(--surface-3);
}
img {
  width: 86%;
  height: 86%;
  object-fit: contain;
  filter: drop-shadow(var(--shadow-drop));
}
.placeholder {
  font: 700 1.1rem var(--font-num);
  color: var(--muted);
  letter-spacing: 0.08em;
}
.pulse {
  animation: fade 1.4s ease-in-out infinite;
}
@keyframes fade {
  50% {
    opacity: 0.4;
  }
}
.type {
  position: absolute;
  left: 0.5rem;
  top: 0.5rem;
  padding: 0.05rem 0.4rem;
  border-radius: 5px;
  font: 700 0.68rem var(--font-num);
  background: var(--pine);
  color: var(--on-pine);
}
.pptx .type {
  background: var(--file-pptx);
  color: var(--on-file-pptx);
}
</style>
