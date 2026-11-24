// 课表仓库保存学期设置和排课结果，计算规则由 core/schedule 负责。
import { defineStore } from 'pinia'
import { seed } from '../services/seed'
import type { Course, SemesterConfig } from '../types/models'

export const useScheduleStore = defineStore('schedule', {
  state: () => ({
    semester: structuredClone(seed.semester) as SemesterConfig,
    courses: structuredClone(seed.courses) as Course[],
  }),
  actions: {
    saveCourse(course: Course) {
      const index = this.courses.findIndex((item) => item.id === course.id)
      if (index < 0) this.courses.push(course)
      else this.courses[index] = course
    },
    removeCourse(id: string) {
      this.courses = this.courses.filter((course) => course.id !== id)
    },
    saveSemester(semester: SemesterConfig) {
      this.semester = semester
    },
  },
})
