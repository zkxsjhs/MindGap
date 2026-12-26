<!-- 查看本机数据用量，导出、恢复或清空当前书桌的数据。 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  createBackup,
  inspectBackup,
  summarize,
  applyBackup,
  clearAllData,
  readStorageUsage,
  type Backup,
} from '../services/backup'
import { storageUsage } from '../../courseware/services/fileStore'
import { toast } from '../services/toast'
import { confirmDialog } from '../services/confirm'
import { downloadBlob } from '../services/download'
import { currentUser } from '../services/users'
import StudyIcon from './base/StudyIcon.vue'

const includeFiles = ref(true)
const includeKey = ref(false)
const busy = ref(false)
const missingFiles = ref<string[]>([])
const browserUsage = ref<number>()
const savedUsage = ref<ReturnType<typeof readStorageUsage>>()
const picker = ref<HTMLInputElement>()
const usageLabels = [
  ['schedule', '课程表'],
  ['timer', '专注记录'],
  ['files', '课件索引'],
  ['notes', '笔记'],
  ['snippets', '代码片段'],
  ['ai', 'AI 对话'],
  ['settings', '设置'],
  ['other', '其他本机数据'],
] as const

function size(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}
async function refreshUsage() {
  savedUsage.value = readStorageUsage()
  browserUsage.value = (await storageUsage().catch(() => undefined))?.usage
}
async function exportBackup() {
  busy.value = true
  try {
    const { blob, missing } = await createBackup({
      includeFiles: includeFiles.value,
      includeKey: includeKey.value,
    })
    const stamp = new Date().toISOString().slice(0, 10)
    downloadBlob(blob, 'MindGap-备份-' + stamp + '.json')
    missingFiles.value = missing
    if (missing.length)
      toast('已导出，但有 ' + missing.length + ' 份课件没能打包。', { tone: 'warning' })
    else toast('备份已导出（' + size(blob.size) + '）', { tone: 'success' })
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
  const originals = backup.files?.length ?? 0
  const ok = await confirmDialog({
    title: '恢复到「' + currentUser.value?.name + '」的书桌？',
    message: [
      '备份时间：' + new Date(backup.exportedAt).toLocaleString('zh-CN'),
      `${s.courses} 门课、${s.notes} 条笔记、${s.snippets} 个代码片段、${s.sessions} 条专注记录。`,
      `课件共 ${s.files} 份，备份里有 ${originals} 份原件。`,
      originals < s.files ? '缺少的原件在新设备上打不开，请先确认手边还有原文件。' : '',
      '同类数据会被替换。要保留现在的内容，请先取消并导出备份。',
    ]
      .filter(Boolean)
      .join('\n'),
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
    toast(error instanceof Error ? error.message : '恢复失败，请检查备份文件。', { tone: 'error' })
  } finally {
    busy.value = false
  }
}
async function clearAll() {
  const ok = await confirmDialog({
    title: '清空「' + currentUser.value?.name + '」的书桌？',
    message:
      '课程、课件、笔记、代码、专注记录、AI 对话和密钥都会删除。名字和登录密码会保留。清空后无法撤销，建议先导出备份。',
    confirmText: '确认清空',
    danger: true,
  })
  if (!ok) return
  busy.value = true
  try {
    await clearAllData()
  } catch {
    toast('没能清空书桌，请检查浏览器的存储权限后重试。', { tone: 'error' })
  } finally {
    busy.value = false
  }
}
onMounted(() => {
  void refreshUsage()
  window.addEventListener('storage', refreshUsage)
})
onBeforeUnmount(() => window.removeEventListener('storage', refreshUsage))
</script>
<template>
  <div class="stack">
    <div class="block storage-block">
      <div>
        <h3>本机数据占用</h3>
        <template v-if="savedUsage">
          <p class="small muted">当前书桌的文本数据约占 {{ size(savedUsage.currentBytes) }}。</p>
          <dl class="usage-list small">
            <div v-for="[id, label] in usageLabels" :key="id">
              <dt>{{ label }}</dt>
              <dd class="num">{{ size(savedUsage.categories.get(id) ?? 0) }}</dd>
            </div>
          </dl>
          <p class="small muted">同一站点的文本数据约占 {{ size(savedUsage.originBytes) }}。</p>
          <p v-if="savedUsage.nearLimit" class="small error-text" role="status">
            文本存储接近浏览器的常见上限。请先导出备份，或清理旧的 AI 对话。
          </p>
        </template>
        <p v-else class="small muted">暂时无法读取本机文本存储用量。</p>
        <p v-if="browserUsage !== undefined" class="small muted">
          浏览器报告的站点用量约为 {{ size(browserUsage) }}，包含课件与离线缓存。
        </p>
      </div>
    </div>
    <div class="block">
      <div>
        <h3>导出备份</h3>
        <p class="small muted">备份会保存为 JSON 文件，默认不带 AI 密钥。</p>
        <p v-if="missingFiles.length" class="small error-text" role="alert">
          上次备份只保存了这些课件的记录，请另外保留原件。{{ missingFiles.join('、') }}
        </p>
      </div>
      <div class="stack tight">
        <label class="check small">
          <input v-model="includeFiles" type="checkbox" />
          一起打包课件原件
        </label>
        <label class="check small">
          <input v-model="includeKey" type="checkbox" />
          包含 AI 密钥（会以明文保存，请勿分享）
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
        <p class="small muted">只清空当前书桌。其他用户的资料会保留。</p>
      </div>
      <div class="toolbar">
        <button class="btn danger" :disabled="busy" @click="clearAll">清空当前书桌</button>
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
.storage-block {
  grid-template-columns: minmax(0, 1fr);
}
.usage-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: 0.25rem 1.25rem;
  margin: 0.45rem 0;
}
.usage-list > div {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}
.usage-list dd {
  margin: 0;
}
@media (max-width: 639px) {
  .block {
    grid-template-columns: 1fr;
  }
}
</style>
