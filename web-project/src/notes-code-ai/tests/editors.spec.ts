// @vitest-environment jsdom
// 笔记与代码库的编辑器：自动保存、Markdown 编辑助手、代码输入框、片段表单和笔记引用渲染。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NoteEditor from '../components/notes/NoteEditor.vue'
import SnippetForm from '../components/snippets/SnippetForm.vue'
import CodeEditor from '../components/snippets/CodeEditor.vue'
import { renderNote, anchorLabel } from '../core/markdown/references'
import { plainText, titleFromContent } from '../core/markdown/plain'
import { useTextEdit } from '../composables/useTextEdit'
import { useNotesStore } from '../stores/notes'
import { useSnippetsStore } from '../stores/snippets'
import type { Note, Snippet } from '../../shell/types/models'

const stubs = { RouterLink: { template: '<a><slot /></a>' } }

beforeEach(() => {
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.useRealTimers()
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
