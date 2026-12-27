// 阅读页的本页笔记：按「课件 + 页码」筛选钉住的笔记，起草、保存（返回保存的笔记供完整编辑器接着用）与删除（可撤销）。
import { reactive, computed } from 'vue'
import { useNotesStore } from '../../notes-code/stores/notes'
import { toast, toastUndo } from '../../shell/services/toast'
import type { Note, StudyFile } from '../../shell/types/models'

export function usePageNotes(options: { file: () => StudyFile | undefined; page: () => number }) {
  const notes = useNotesStore()
  // 翻页再返回时保留未提交的内容，避免把上一页的草稿误存到这一页。
  const drafts = reactive(new Map<string, string>())
  const draftKey = computed(() => options.file()?.id + ':' + options.page())
  const draft = computed({
    get: () => drafts.get(draftKey.value) ?? '',
    set(value: string) {
      if (value) drafts.set(draftKey.value, value)
      else drafts.delete(draftKey.value)
    },
  })
  const pageNotes = computed(() =>
    notes.notes.filter(
      (n) => n.anchor?.fileId === options.file()?.id && n.anchor?.page === options.page(),
    ),
  )
  const fileNotes = computed(
    () => notes.notes.filter((n) => n.anchor?.fileId === options.file()?.id).length,
  )

  function saveNote(): Note | undefined {
    const text = draft.value.trim()
    const target = options.file()
    if (!text || !target) return undefined
    // 多行时第一行作标题、其余作正文；只有一行时整行既是标题也是正文
    const [head, ...rest] = text.split('\n')
    const first = head.replace(/^#+\s*/, '').trim()
    const body = rest.join('\n').trim()
    const now = Date.now()
    const note: Note = {
      id: crypto.randomUUID(),
      title:
        (first.length > 40 ? first.slice(0, 40) + '…' : first) ||
        '第 ' + options.page() + ' 页笔记',
      content: body || text,
      courseId: target.courseId,
      tags: [],
      anchor: { fileId: target.id, page: options.page() },
      createdAt: now,
      updatedAt: now,
    }
    notes.saveNote(note)
    draft.value = ''
    toast('笔记已钉在第 ' + options.page() + ' 页', { tone: 'success' })
    return note
  }
  function removeNote(id: string) {
    const removed = notes.removeNote(id)
    if (removed) toastUndo('已删除笔记', () => notes.saveNote(removed))
  }
  return { draft, pageNotes, fileNotes, saveNote, removeNote }
}
