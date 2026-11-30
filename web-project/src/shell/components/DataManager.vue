<!-- 备份导出、备份恢复和清空数据。恢复前先展示备份内容并确认。 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  createBackup,
  inspectBackup,
  summarize,
  applyBackup,
  clearAllData,
  type Backup,
} from '../services/backup'
import { storageUsage } from '../../courseware/services/fileStore'
import { toast } from '../services/toast'
import { confirmDialog } from '../services/confirm'
import { downloadBlob } from '../services/download'
import StudyIcon from './base/StudyIcon.vue'

const includeFiles = ref(true)
const includeKey = ref(false)
const busy = ref(false)
const usage = ref('')
const picker = ref<HTMLInputElement>()

function size(bytes: number) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}
async function refreshUsage() {
  const value = await storageUsage()
  usage.value = value ? '已使用 ' + size(value.usage) : ''
}
async function exportBackup() {
  busy.value = true
  try {
    const blob = await createBackup({
      includeFiles: includeFiles.value,
      includeKey: includeKey.value,
    })
    const stamp = new Date().toISOString().slice(0, 10)
    downloadBlob(blob, 'MindGap-备份-' + stamp + '.json')
    toast('备份已导出（' + size(blob.size) + '）', { tone: 'success' })
  } catch (error) {
    toast(error instanceof Error ? error.message : '导出失败，请重试', { tone: 'error' })
  } finally {
    busy.value = false
  }
}
async function importBackup(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  let backup: Backup
  try {
    backup = inspectBackup(await file.text())
  } catch (error) {
    toast(error instanceof Error ? error.message : '无法读取备份', { tone: 'error' })
    return
  }
  const s = summarize(backup)
  const ok = await confirmDialog({
    title: '用这份备份覆盖当前数据？',
    message:
      '备份时间：' +
      new Date(backup.exportedAt).toLocaleString('zh-CN') +
      '\n包含 ' +
      s.courses +
      ' 门课程、' +
      s.files +
      ' 份课件、' +
      s.notes +
      ' 条笔记、' +
      s.snippets +
      ' 个代码片段、' +
      s.sessions +
      ' 条专注记录。\n\n当前的同类数据会被替换。',
    confirmText: '恢复备份',
    danger: true,
  })
  if (!ok) return
  busy.value = true
  try {
    await applyBackup(backup)
    toast('备份已恢复', { tone: 'success' })
    void refreshUsage()
  } catch (error) {
    toast(error instanceof Error ? error.message : '恢复失败，当前数据没有改动', { tone: 'error' })
  } finally {
    busy.value = false
  }
}
async function clearAll() {
  const ok = await confirmDialog({
    title: '清空全部数据？',
    message:
      '课程、课件、笔记、代码片段、专注记录、AI 对话和密钥都会被删除，且无法撤销。建议先导出备份。',
    confirmText: '清空全部数据',
    danger: true,
  })
  if (ok) await clearAllData()
}
onMounted(refreshUsage)
</script>
<template>
  <div class="stack">
    <div class="block">
      <div>
        <h3>导出备份</h3>
        <p class="small muted">
          生成一个 JSON 文件，保存全部课程、笔记、代码片段和专注记录。{{ usage }}
        </p>
      </div>
      <div class="stack tight">
        <label class="check small">
          <input v-model="includeFiles" type="checkbox" />
          包含课件文件（文件会变大）
        </label>
        <label class="check small">
          <input v-model="includeKey" type="checkbox" />
          包含 AI 密钥（请妥善保管备份文件）
        </label>
        <div class="toolbar">
          <button class="btn primary" :disabled="busy" @click="exportBackup">
            <StudyIcon name="download" :size="17" />
            导出备份
          </button>
        </div>
      </div>
    </div>
    <div class="block">
      <div>
        <h3>恢复备份</h3>
        <p class="small muted">选择之前导出的备份文件，确认后覆盖当前数据。</p>
      </div>
      <div class="toolbar">
        <button class="btn" :disabled="busy" @click="picker?.click()">
          <StudyIcon name="upload" :size="17" />
          选择备份文件
        </button>
        <input
          ref="picker"
          type="file"
          accept=".json,application/json"
          class="sr-only"
          @change="importBackup"
        />
      </div>
    </div>
    <div class="block danger-zone">
      <div>
        <h3>清空数据</h3>
        <p class="small muted">删除这台电脑上 MindGap 保存的所有内容，恢复到第一次打开的样子。</p>
      </div>
      <div class="toolbar">
        <button class="btn danger" :disabled="busy" @click="clearAll">清空全部数据</button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.block {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.75rem 1.5rem;
  align-items: start;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--line);
}
.block:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.block h3 {
  margin-bottom: 0.15rem;
}
@media (max-width: 640px) {
  .block {
    grid-template-columns: 1fr;
  }
}
</style>
