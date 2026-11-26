// @vitest-environment jsdom
// 通过实际 Vue 表单验证输入、通过 Pinia 验证存储、通过渲染结果验证页引用。
// 应用初始没有任何课程，每个用例自己准备需要的数据。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NoteEditor from '../src/components/notes/NoteEditor.vue'
import CourseForm from '../src/components/schedule/CourseForm.vue'
import ImportPreview from '../src/components/schedule/ImportPreview.vue'
import SemesterForm from '../src/components/schedule/SemesterForm.vue'
import SnippetForm from '../src/components/snippets/SnippetForm.vue'
import CodeEditor from '../src/components/snippets/CodeEditor.vue'
import { renderNote, anchorLabel } from '../src/core/markdown/references'
import { plainText, titleFromContent } from '../src/core/markdown/plain'
import { useTextEdit } from '../src/composables/useTextEdit'
import { useNotesStore } from '../src/stores/notes'
import { useScheduleStore } from '../src/stores/schedule'
import { useTimerStore } from '../src/stores/timer'
import { useSnippetsStore } from '../src/stores/snippets'
import type { Course, CourseSession, Note, Snippet } from '../src/types/models'

const stubs = { RouterLink: { template: '<a><slot /></a>' } }
const allWeeks = Array.from({ length: 16 }, (_, i) => i + 1)
function course(id: string, name: string, session: Partial<CourseSession> = {}): Course {
  return {
    id,
    name,
    teacher: '',
    location: '',
    color: '#2f6fd0',
    sessions: [{ dayOfWeek: 1, startPeriod: 1, endPeriod: 2, weeks: allWeeks, ...session }],
    createdAt: 1,
    updatedAt: 1,
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.useRealTimers()
})

it('批量导入会保留无效原文，一行存在冲突时整批不提交', async () => {
  const wrapper = mount(ImportPreview, {
    props: { initialText: '周末实验 周日 1-2节 1-15单 R101 林老师\n待排实验课' },
  })
  const rows = wrapper.findAll('.row-card')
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
  const saved = wrapper.emitted<[Course[]]>('save')![0][0]
  expect(saved).toHaveLength(2)
  // 自动分配不同的颜色
  expect(new Set(saved.map((c) => c.color)).size).toBe(2)
})

it('同名的多行导入合并成一门课的多个时段', async () => {
  const wrapper = mount(ImportPreview, {
    props: { initialText: '高等数学 周一 1-2节 1-16周\n高等数学 周三 3-4节 1-16周' },
  })
  await wrapper.get('button.primary').trigger('click')
  const [courses] = wrapper.emitted<[Course[]]>('save')![0]
  expect(courses).toHaveLength(1)
  expect(courses[0].sessions.map((s) => s.dayOfWeek)).toEqual([1, 3])
})

it('学期周数不能少于已排课程的周次，节次时间不能重叠', async () => {
  useScheduleStore().saveCourse(course('ds', '数据结构'))
  const wrapper = mount(SemesterForm)
  await wrapper.get('input[type=number]').setValue('10')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.get('[role="alert"]').text()).toContain('第 16 周')
  await wrapper.get('input[type=number]').setValue('18')
  await wrapper.findAll('input[type=time]')[2].setValue('08:20')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.get('[role="alert"]').text()).toContain('重叠')
})

it('保存学期设置后标记为已配置，开学日期规整到周一', async () => {
  const schedule = useScheduleStore()
  expect(schedule.configured).toBe(false)
  const wrapper = mount(SemesterForm)
  await wrapper.get('input[type=date]').setValue('2026-09-10')
  await wrapper.get('form').trigger('submit')
  const [semester] = wrapper.emitted<[{ startDate: string }]>('save')![0]
  expect(semester.startDate).toBe('2026-09-07')
  schedule.saveSemester(semester as never)
  expect(schedule.configured).toBe(true)
})

it('新课程与已有课程时间重叠时不能保存，换到空闲周次后可以保存', async () => {
  useScheduleStore().saveCourse(course('ds', '数据结构'))
  const wrapper = mount(CourseForm, { props: { cell: { day: 1, period: 2 } } })
  await wrapper.find('input').setValue('研讨课')
  await wrapper.find('form').trigger('submit')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.get('[role="alert"]').text()).toContain('和「数据结构」时间重叠')
  await wrapper.find('input[placeholder^="例如 1-16"]').setValue('17-18')
  await wrapper.find('form').trigger('submit')
  const [saved] = wrapper.emitted<[Course]>('save')![0]
  expect(saved.name).toBe('研讨课')
  expect(saved.sessions[0]).toMatchObject({ dayOfWeek: 1, startPeriod: 2, weeks: [17, 18] })
})

it('课程名不能为空', async () => {
  const wrapper = mount(CourseForm)
  await wrapper.find('form').trigger('submit')
  expect(wrapper.emitted('save')).toBeUndefined()
  expect(wrapper.find('[role="alert"]').exists()).toBe(true)
})

it('编辑同一课程只更新一份数据，删除后可以撤销', () => {
  const schedule = useScheduleStore()
  schedule.saveCourse(course('a', '数据结构'))
  schedule.saveCourse(course('b', '计算机网络', { dayOfWeek: 2 }))
  schedule.saveCourse({ ...schedule.courses[0], name: '改名后的课程' })
  expect(schedule.courses).toHaveLength(2)
  expect(schedule.courses[0].name).toBe('改名后的课程')
  const removed = schedule.removeCourse('a')!
  expect(schedule.courses.map((c) => c.id)).toEqual(['b'])
  schedule.restoreCourse(removed.course, removed.index)
  expect(schedule.courses.map((c) => c.id)).toEqual(['a', 'b'])
})

describe('笔记编辑器', () => {
  it('停笔后自动保存，标题留空时取正文第一行，并带上课件页锚点', async () => {
    vi.useFakeTimers()
    const wrapper = mount(NoteEditor, {
      props: { initialAnchor: { fileId: 'slides', page: 2 }, initialCourse: 'ds', delay: 100 },
      global: { stubs },
    })
    await wrapper.find('textarea').setValue('## 队列\n先进先出')
    expect(wrapper.emitted('save')).toBeUndefined()
    vi.advanceTimersByTime(150)
    const note = wrapper.emitted<[Note]>('save')![0][0]
    expect(note).toMatchObject({
      title: '队列',
      content: '## 队列\n先进先出',
      courseId: 'ds',
      anchor: { fileId: 'slides', page: 2 },
    })
    const store = useNotesStore()
    store.saveNote(note)
    // 同一个编辑器继续修改，更新的是同一条笔记
    await wrapper.find('input').setValue('队列与栈')
    vi.advanceTimersByTime(150)
    const second = wrapper.emitted<[Note]>('save')![1][0]
    expect(second.id).toBe(note.id)
    expect(second.title).toBe('队列与栈')
  })

  it('空白的新笔记离开时不会保存，有内容的草稿离开时立即保存', async () => {
    const onBlank = vi.fn()
    const blank = mount(NoteEditor, { props: { delay: 5000, onSave: onBlank }, global: { stubs } })
    await blank.find('input').setValue('   ')
    blank.unmount()
    expect(onBlank).not.toHaveBeenCalled()

    const onDraft = vi.fn()
    const draft = mount(NoteEditor, { props: { delay: 5000, onSave: onDraft }, global: { stubs } })
    await draft.find('textarea').setValue('还没停笔就切走了')
    draft.unmount()
    expect(onDraft).toHaveBeenCalledOnce()
    expect((onDraft.mock.calls[0][0] as Note).content).toBe('还没停笔就切走了')
  })

  it('其他地方更新了笔记（例如 AI 润色）时，编辑器载入新内容', async () => {
    const note: Note = {
      id: 'n',
      title: '旧标题',
      content: '旧内容',
      tags: [],
      createdAt: 1,
      updatedAt: 1,
    }
    const wrapper = mount(NoteEditor, { props: { note }, global: { stubs } })
    await wrapper.setProps({ note: { ...note, content: '润色后的内容', updatedAt: 2 } })
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('润色后的内容')
    wrapper.unmount()
    expect(wrapper.emitted('save')).toBeUndefined()
  })

  it('删除按钮把当前笔记交给页面处理', async () => {
    const note: Note = {
      id: 'n',
      title: '题',
      content: '文',
      tags: ['a'],
      createdAt: 1,
      updatedAt: 1,
    }
    const wrapper = mount(NoteEditor, { props: { note }, global: { stubs } })
    await wrapper.find('[aria-label="更多操作"]').trigger('click')
    await wrapper.find('.danger-item').trigger('click')
    expect(wrapper.emitted<[Note]>('remove')![0][0].id).toBe('n')
  })
})

describe('文本编辑助手', () => {
  function setup(value: string, start: number, end = start) {
    const area = document.createElement('textarea')
    document.body.appendChild(area)
    area.value = value
    area.setSelectionRange(start, end)
    const el = ref(area)
    const text = ref(value)
    return { text, edit: useTextEdit(el, text) }
  }
  it('列表行回车续写项目符号，空项回车结束列表，有序列表自动加一', () => {
    let s = setup('- 苹果', 4)
    s.edit.newline(true)
    expect(s.text.value).toBe('- 苹果\n- ')
    s = setup('- 苹果\n- ', 7)
    s.edit.newline(true)
    expect(s.text.value).toBe('- 苹果\n')
    s = setup('2. 第二步', 6)
    s.edit.newline(true)
    expect(s.text.value).toBe('2. 第二步\n3. ')
    s = setup('- [x] 完成', 8)
    s.edit.newline(true)
    expect(s.text.value).toBe('- [x] 完成\n- [ ] ')
    s = setup('普通一行', 4)
    expect(s.edit.newline(true)).toBe(false)
  })
  it('包裹选区、给多行加前缀再次点击取消、缩进与反缩进', () => {
    let s = setup('重点内容', 0, 2)
    s.edit.wrap('**')
    expect(s.text.value).toBe('**重点**内容')
    s = setup('一\n二', 0, 3)
    s.edit.prefixLines('> ')
    expect(s.text.value).toBe('> 一\n> 二')
    s = setup('> 一\n> 二', 0, 7)
    s.edit.prefixLines('> ')
    expect(s.text.value).toBe('一\n二')
    s = setup('a\nb', 0, 3)
    s.edit.indent(false, '    ')
    expect(s.text.value).toBe('    a\n    b')
    s = setup('    a\n  b', 0, 9)
    s.edit.indent(true, '    ')
    expect(s.text.value).toBe('a\nb')
  })
})

it('代码输入框 Tab 插入缩进而不是跳走，Python 用 4 个空格', async () => {
  const wrapper = mount(CodeEditor, {
    props: { modelValue: 'if x:', language: 'Python', 'onUpdate:modelValue': () => {} },
  })
  const area = wrapper.find('textarea')
  ;(area.element as HTMLTextAreaElement).setSelectionRange(5, 5)
  await area.trigger('keydown', { key: 'Enter' })
  const value = wrapper.emitted<[string]>('update:modelValue')!.at(-1)![0]
  expect(value).toBe('if x:\n    ')
})

it('片段表单保留原始缩进，收藏与使用频次作用于同一条目', async () => {
  const form = mount(SnippetForm)
  await form.find('form').trigger('submit')
  expect(form.emitted('save')).toBeUndefined()
  expect(form.text()).toContain('给片段起个名字')
  await form.find('input[maxlength="120"]').setValue('数组示例')
  const code = '  const numbers = [1, 2]'
  await form.find('textarea').setValue(code + '\n\n')
  await form.find('form').trigger('submit')
  const item = form.emitted<[Snippet]>('save')![0][0]
  expect(item.code).toBe(code)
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
    expect(html).toContain('href="#/snippets/s"')
    expect(html).toContain('<code>[[snippet:s]]</code>')
  })
  it('缺失或越界的目标显示已失效，原始 HTML 作为文字呈现', () => {
    const html = renderNote('[[slide:f#9]] [[snippet:missing]] <b>字</b>', files, snippets)
    expect(html.match(/已失效/g)).toHaveLength(2)
    expect(html).toContain('&lt;b&gt;')
    expect(anchorLabel({ fileId: 'gone', page: 1 }, files)).toBe('课件已删除')
  })
  it('待办清单渲染成勾选框，代码块带语法高亮', () => {
    const html = renderNote('- [ ] 未做\n- [x] 已做\n\n```cpp\nint a = 1;\n```', files, snippets)
    expect(html).toContain('class="task-box"')
    expect(html).toContain('class="task-box done"')
    expect(html).toContain('hljs-type')
  })
  it('列表摘要去掉 Markdown 记号，没写标题时取第一行', () => {
    expect(plainText('## 标题\n- [ ] **重点** [[slide:f#1]]')).toBe('标题 重点 [课件页]')
    expect(titleFromContent('\n\n# 红黑树的性质\n正文')).toBe('红黑树的性质')
  })
})
