// @vitest-environment jsdom
// 通过实际 Vue 表单验证输入、通过 Pinia 验证存储、通过渲染结果验证页引用。
import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NoteEditor from '../src/components/notes/NoteEditor.vue'
import CourseForm from '../src/components/schedule/CourseForm.vue'
import ImportPreview from '../src/components/schedule/ImportPreview.vue'
import SemesterForm from '../src/components/schedule/SemesterForm.vue'
import SnippetForm from '../src/components/snippets/SnippetForm.vue'
import { renderNote, anchorLabel } from '../src/core/markdown/references'
import { useNotesStore } from '../src/stores/notes'
import { useScheduleStore } from '../src/stores/schedule'
import { useTimerStore } from '../src/stores/timer'
import { useSnippetsStore } from '../src/stores/snippets'
import type { Note, Snippet } from '../src/types/models'

beforeEach(() => {
  setActivePinia(createPinia())
})
it('批量导入会保留无效原文，一行存在冲突时整批不提交', async () => {
  const wrapper = mount(ImportPreview, {
    props: { initialText: '周末实验 周日 1-2节 1-15单 R101 林老师\n待排实验课' },
  })
  const rows = wrapper.findAll('fieldset')
  expect(rows[1].text()).toContain('待排实验课')
  const pending = rows[1].findAll('input')
  await pending[0].setValue('第二门课')
  await rows[1].get('select').setValue('7')
  await pending[1].setValue('2')
  await pending[2].setValue('3')
  await pending[3].setValue('3,5')
  await wrapper.get('button.primary').trigger('click')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.get('[role="alert"]').text()).toContain('冲突')
  await pending[3].setValue('2-16双')
  await wrapper.get('button.primary').trigger('click')
  expect(wrapper.emitted('save')?.[0][0]).toHaveLength(2)
})
it('学期总周数不能截断已排课程，节次时间不能重叠', async () => {
  const wrapper = mount(SemesterForm)
  await wrapper.get('input[type=number]').setValue('2')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.get('[role="alert"]').text()).toContain('现有课程')
  await wrapper.get('input[type=number]').setValue('18')
  await wrapper.findAll('input[type=time]')[2].setValue('08:20')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.get('[role="alert"]').text()).toContain('时间重叠')
})
it('拒绝空笔记，保存带页锚点的草稿后可重新取回', async () => {
  const wrapper = mount(NoteEditor, { props: { anchor: { fileId: 'slides', page: 2 } } })
  await wrapper.find('form').trigger('submit')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.get('[role="alert"]').text()).toContain('标题')
  await wrapper.find('input').setValue('队列')
  await wrapper.find('textarea').setValue('先进先出')
  await wrapper.find('form').trigger('submit')
  const note = wrapper.emitted<[Note]>('save')![0][0]
  const store = useNotesStore()
  store.saveNote(note)
  expect(store.notes.find((item) => item.id === note.id)?.anchor).toEqual({
    fileId: 'slides',
    page: 2,
  })
  store.removeNote(note.id)
  expect(store.notes.some((item) => item.id === note.id)).toBe(false)
})
it('课程结束节不能早于开始节', async () => {
  const wrapper = mount(CourseForm)
  await wrapper.find('input').setValue('研讨课')
  const selects = wrapper.findAll('select')
  await selects[1].setValue('3')
  await selects[2].setValue('1')
  await wrapper.find('form').trigger('submit')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.get('[role="alert"]').text()).toContain('结束节不能早于开始节')
})
it('编辑同一课程只更新一份数据', () => {
  const schedule = useScheduleStore()
  const first = schedule.courses[0]
  const count = schedule.courses.length
  schedule.saveCourse({ ...first, name: '改名后的课程' })
  expect(schedule.courses).toHaveLength(count)
  expect(schedule.courses[0].name).toBe('改名后的课程')
})
it('片段表单保留原始缩进，收藏与使用频次作用于同一条目', async () => {
  const form = mount(SnippetForm)
  await form.find('input').setValue('数组示例')
  const code = '  const numbers = [1, 2]'
  await form.find('textarea').setValue(code)
  await form.find('form').trigger('submit')
  const item = form.emitted<[Snippet]>('save')![0][0]
  const store = useSnippetsStore()
  store.saveSnippet(item)
  store.toggleStar(item.id)
  store.markCopied(item.id)
  expect(store.snippets.find((row) => row.id === item.id)).toMatchObject({
    code,
    starred: true,
    useCount: 1,
  })
})
it('同一过期时间被两个组件结算时只生成一条记录', async () => {
  const timer = useTimerStore()
  const total = timer.sessions.length
  await timer.dispatch({ type: 'start' }, 1000)
  const deadline = timer.timerState.endAt
  await Promise.all([
    timer.dispatch({ type: 'tick' }, deadline),
    timer.dispatch({ type: 'tick' }, deadline),
  ])
  expect(timer.sessions).toHaveLength(total + 1)
  expect(timer.sessions[0].status).toBe('completed')
})
describe('笔记引用', () => {
  const files = [{ id: 'f', name: '结构', pageCount: 2 }]
  const snippets = [{ id: 's', title: '排序' }]
  it('支持课件与代码引用，代码块里的语法按原文显示', () => {
    const html = renderNote('[[slide:f#2]] [[snippet:s]] `[[snippet:s]]`', files, snippets)
    expect(html).toContain('href="#/reader/f?page=2"')
    expect(html).toContain('href="#/snippets?id=s"')
    expect(html).toContain('<code>[[snippet:s]]</code>')
  })
  it('缺失或越界的目标显示已失效，原始 HTML 作为文字呈现', () => {
    const html = renderNote('[[slide:f#9]] [[snippet:missing]] <b>字</b>', files, snippets)
    expect(html.match(/已失效/g)).toHaveLength(2)
    expect(html).toContain('&lt;b&gt;')
    expect(anchorLabel({ fileId: 'gone', page: 1 }, files)).toBe('课件已删除')
  })
})
