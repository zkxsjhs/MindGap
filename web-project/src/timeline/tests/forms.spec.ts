// @vitest-environment jsdom
// 课程表表单与计时：文字导入、学期设置、课程冲突、撤销删除，以及同一时刻被两处结算只记一次。
// 应用初始没有任何课程，每个用例自己准备需要的数据。
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CourseForm from '../components/schedule/CourseForm.vue'
import ImportPreview from '../components/schedule/ImportPreview.vue'
import SemesterForm from '../components/schedule/SemesterForm.vue'
import { useScheduleStore } from '../stores/schedule'
import { useTimerStore } from '../stores/timer'
import type { Course, CourseSession } from '../../shell/types/models'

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

async function previewTimetable(text: string) {
  // 网页端支持预填导入，鸿蒙端从用户粘贴的文本开始预览。
  if (import.meta.env.MODE !== 'harmony') {
    return mount(ImportPreview, { props: { initialText: text } })
  }
  const wrapper = mount(ImportPreview)
  await wrapper.get('textarea').setValue(text)
  await wrapper.get('.toolbar button.btn').trigger('click')
  return wrapper
}

it('批量导入会保留无效原文，一行存在冲突时整批不提交', async () => {
  const wrapper = await previewTimetable('周末实验 周日 1-2节 1-15单 R101 林老师\n待排实验课')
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
  const wrapper = await previewTimetable('高等数学 周一 1-2节 1-16周\n高等数学 周三 3-4节 1-16周')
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
