// 首次升级时只迁移学习数据。旧文件保留在沙箱中，后续切换用户不重复导入。
import { writeFile } from './courseware/services/fileStore'
import { restore, SNAPSHOT_VERSION } from './shell/plugins/snapshot'
import { seed } from './shell/services/seed'
import type { StudySeed } from './shell/types/models'

export async function importPreviousDesk() {
  const marker = 'mindgap-v3:migrated'
  if (!window.MindGapHost || localStorage.getItem(marker) || localStorage.getItem('mindgap:users'))
    return
  const response = await fetch('./upgrade/desk')
  if (!response.ok) throw new Error('旧版文件不可读')
  const input = await response.json()
  const data = restore(input, { ...seed }) as unknown as StudySeed
  const stores: Record<string, unknown> = {}
  if (data.semester.startDate) {
    stores.schedule = { semester: data.semester, courses: data.courses, configured: true }
  }
  if (input.timerSettings || data.sessions.length) {
    stores.timer = {
      settings: data.timerSettings,
      timerState: data.timerState,
      sessions: data.sessions.reverse(),
    }
  }
  if (data.notes.length) stores.notes = { notes: data.notes }
  if (data.snippets.length) stores.snippets = { snippets: data.snippets }
  if (data.files.length) {
    for (const file of data.files) {
      const r = await fetch('./upgrade/' + encodeURIComponent(file.id) + '.' + file.type)
      if (!r.ok) throw new Error('旧课件未找到')
      const blob = await r.blob()
      if (blob.size !== file.size) throw new Error('旧课件大小不一致')
      await writeFile(file.id, blob)
    }
    stores.files = { files: data.files }
  }
  for (const [key, value] of Object.entries(stores)) {
    localStorage.setItem(
      'mindgap:' + key,
      JSON.stringify({ version: SNAPSHOT_VERSION, data: value }),
    )
  }
  localStorage.setItem(marker, '1')
}
