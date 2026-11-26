// 课表仓库保存学期设置和排课结果，计算规则由 core/schedule 负责。
// 初始没有任何课程；configured 表示用户已经确认过开学日期和作息时间。
import { defineStore } from 'pinia'
import { defaultSemester } from '../../shell/services/seed'
import type { Course, SemesterConfig } from '../../shell/types/models'

export const useScheduleStore = defineStore('schedule', {
  state: () => ({
    semester: defaultSemester() as SemesterConfig,
    courses: [] as Course[],
    configured: false,
  }),
  getters: {
    courseName: (state) => (id?: string) =>
      state.courses.find((course) => course.id === id)?.name ?? '',
    courseColor: (state) => (id?: string) =>
      state.courses.find((course) => course.id === id)?.color ?? '',
  },
  actions: {
    saveCourse(course: Course) {
      const index = this.courses.findIndex((item) => item.id === course.id)
      if (index < 0) this.courses.push(course)
      else this.courses[index] = course
    },
    removeCourse(id: string) {
      const index = this.courses.findIndex((course) => course.id === id)
      if (index < 0) return undefined
      const [removed] = this.courses.splice(index, 1)
      return { course: removed, index }
    },
    restoreCourse(course: Course, index: number) {
      if (this.courses.some((item) => item.id === course.id)) return
      this.courses.splice(Math.min(index, this.courses.length), 0, course)
    },
    saveSemester(semester: SemesterConfig) {
      this.semester = semester
      this.configured = true
    },
  },
})
