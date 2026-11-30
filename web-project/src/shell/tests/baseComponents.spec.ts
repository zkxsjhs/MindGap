// @vitest-environment jsdom
// 验证公共列表组件、弹出菜单和标签输入的点击、分页及键盘操作。
import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import AiMenuButton from '../components/base/AiMenuButton.vue'
import ListPane from '../components/base/ListPane.vue'
import SearchBox from '../components/base/SearchBox.vue'
import TagInput from '../components/base/TagInput.vue'

afterEach(() => {
  document.body.replaceChildren()
})

it('输入和清除搜索词时更新模型，清除后回到输入框', async () => {
  const box = mount(SearchBox, {
    attachTo: document.body,
    props: {
      label: '搜索笔记',
      modelValue: '',
    },
  })
  const input = box.get<HTMLInputElement>('input')
  expect(input.attributes('aria-label')).toBe('搜索笔记')
  await input.setValue('离散数学')
  expect(box.emitted('update:modelValue')).toEqual([['离散数学']])
  await box.get('[aria-label="清除搜索"]').trigger('click')
  expect(box.emitted('update:modelValue')).toEqual([['离散数学'], ['']])
  expect(input.element.value).toBe('')
  expect(document.activeElement).toBe(input.element)
  box.unmount()
})

it('渲染筛选和列表插槽，分页发出目标页码', async () => {
  const pane = mount(ListPane, {
    props: {
      title: '笔记',
      label: '笔记列表',
      count: 23,
      unit: '篇',
      pagination: { page: 1, pageCount: 3, total: 21 },
    },
    slots: { search: '搜索', filters: '筛选', default: '笔记内容' },
  })
  expect(pane.text()).toContain('共 23 篇')
  expect(pane.text()).toContain('筛选')
  expect(pane.text()).toContain('笔记内容')
  await pane.get('[aria-label="下一页"]').trigger('click')
  expect(pane.emitted('pageChange')).toEqual([[2]])
})

const items = [
  { id: 'outline', label: '生成提纲' },
  { id: 'disabled', label: '暂不可用', disabled: true },
  { id: 'quiz', label: '生成自测题' },
]

it('AI 菜单点击后发出任务编号并关闭', async () => {
  const menu = mount(AiMenuButton, { props: { label: 'AI 整理', items } })
  await menu.get('[aria-haspopup="menu"]').trigger('click')
  await menu.get('[role="menuitem"]').trigger('click')
  expect(menu.emitted('select')).toEqual([['outline']])
  expect(menu.find('[role="menu"]').exists()).toBe(false)
})

it('打开菜单后聚焦首项，方向键循环并跳过禁用项，Esc 还原焦点', async () => {
  const menu = mount(AiMenuButton, { attachTo: document.body, props: { label: 'AI 整理', items } })
  const trigger = menu.get('button[aria-haspopup="menu"]')
  await trigger.trigger('click')
  const [first, disabled, last] = menu.findAll('[role="menuitem"]')
  expect(document.activeElement).toBe(first.element)
  expect(disabled.attributes('disabled')).toBeDefined()
  await first.trigger('keydown', { key: 'ArrowUp' })
  expect(document.activeElement).toBe(last.element)
  await last.trigger('keydown', { key: 'ArrowDown' })
  expect(document.activeElement).toBe(first.element)
  await first.trigger('keydown', { key: 'End' })
  expect(document.activeElement).toBe(last.element)
  await last.trigger('keydown', { key: 'Home' })
  expect(document.activeElement).toBe(first.element)
  await first.trigger('keydown', { key: 'Escape' })
  expect(menu.find('[role="menu"]').exists()).toBe(false)
  expect(document.activeElement).toBe(trigger.element)
  menu.unmount()
})

it('方向键高亮标签候选，输入法组字时忽略回车，选中后维持输入焦点', async () => {
  const update = vi.fn()
  const tags = mount(TagInput, {
    attachTo: document.body,
    props: { modelValue: [], suggestions: ['课程', '复习'], 'onUpdate:modelValue': update },
  })
  const input = tags.get<HTMLInputElement>('input')
  expect(input.attributes('role')).toBe('combobox')
  input.element.focus()
  await input.trigger('keydown', { key: 'ArrowDown' })
  await input.trigger('keydown', { key: 'ArrowDown' })
  expect(tags.get('[aria-selected="true"]').text()).toBe('#复习')
  await input.trigger('keydown', { key: 'Enter', isComposing: true })
  expect(update).not.toHaveBeenCalled()
  await input.trigger('keydown', { key: 'Enter' })
  expect(update).toHaveBeenCalledWith(['复习'])
  expect(input.attributes('aria-activedescendant')).toBeUndefined()
  expect(document.activeElement).toBe(input.element)
  tags.unmount()
})
