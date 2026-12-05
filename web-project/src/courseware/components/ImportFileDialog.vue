<!-- 导入课件弹窗：选择或拖入 PDF / PPTX 文件列表、关联课程并显示导入进度。 -->
<script setup lang="ts">
import { ref } from 'vue'
import BaseModal from '../../shell/components/base/BaseModal.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import { fileExtension } from '../stores/files'
import { formatSize } from '../core/format'
import type { Course } from '../../shell/types/models'

defineProps<{
  pending: File[]
  busy: boolean
  done: number
  errors: string[]
  courses: Course[]
}>()
const importCourse = defineModel<string>('importCourse', { required: true })
const emit = defineEmits<{
  choose: [event: Event]
  removePending: [index: number]
  upload: []
  close: []
}>()
const picker = ref<HTMLInputElement>()
</script>
<template>
  <BaseModal
    title="导入课件"
    description="支持 PDF 和 PPTX。旧版 .ppt 请先另存为 .pptx 或 PDF。"
    @close="!busy && emit('close')"
  >
    <div class="stack">
      <button class="drop" type="button" :disabled="busy" @click="picker?.click()">
        <StudyIcon name="upload" :size="24" />
        <b>点击选择文件</b>
        <span>或把文件拖到这里，可以一次选多个</span>
      </button>
      <input
        ref="picker"
        type="file"
        accept=".pdf,.pptx"
        multiple
        class="sr-only"
        @change="emit('choose', $event)"
      />
      <ul v-if="pending.length" class="pending">
        <li v-for="(f, i) in pending" :key="f.name + i">
          <span class="badge">{{ fileExtension(f.name).toUpperCase() }}</span>
          <span class="ellipsis">{{ f.name }}</span>
          <span class="muted small">{{ formatSize(f.size) }}</span>
          <button
            class="btn ghost icon sm"
            :disabled="busy"
            :aria-label="'移除 ' + f.name"
            @click="emit('removePending', i)"
          >
            <StudyIcon name="close" :size="14" />
          </button>
        </li>
      </ul>
      <label v-if="courses.length" class="field">
        <span>关联到课程</span>
        <select v-model="importCourse" :disabled="busy">
          <option value="">不关联</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <div v-if="busy && pending.length" class="progress">
        <i :style="{ width: (done / pending.length) * 100 + '%' }" />
      </div>
      <p v-for="e in errors" :key="e" role="alert">{{ e }}</p>
    </div>
    <template #footer>
      <button class="btn" :disabled="busy" @click="emit('close')">取消</button>
      <button class="btn primary" :disabled="busy || !pending.length" @click="emit('upload')">
        {{
          busy
            ? '正在导入 ' + done + ' / ' + pending.length
            : pending.length
              ? '导入 ' + pending.length + ' 份课件'
              : '导入'
        }}
      </button>
    </template>
  </BaseModal>
</template>
<style scoped>
.drop {
  display: grid;
  justify-items: center;
  gap: 0.3rem;
  padding: 1.6rem 1rem;
  border: 1.5px dashed var(--line-strong);
  border-radius: var(--r-lg);
  background: var(--surface-2);
  color: var(--ink-2);
}
.drop:hover {
  border-color: var(--pine);
  background: var(--pine-soft);
}
.drop svg {
  color: var(--pine);
}
.drop span {
  font-size: 0.84rem;
  color: var(--muted);
}
.pending {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.3rem;
}
.pending li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.35rem 0.5rem;
  border-radius: var(--r-md);
  background: var(--surface-2);
  min-width: 0;
}
.pending .ellipsis {
  flex: 1;
}
</style>
