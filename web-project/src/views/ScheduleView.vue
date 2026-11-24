<!-- 课表页统一协调周次切换、课程编辑、文本导入和学期导出。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { getWeekIndex } from '../core/schedule'
import { useScheduleStore } from '../stores/schedule'
import type { Course, SemesterConfig } from '../types/models'
import { toast } from '../services/toast'
import BaseModal from '../components/base/BaseModal.vue'
import TimetableGrid from '../components/schedule/TimetableGrid.vue'
import CourseForm from '../components/schedule/CourseForm.vue'
import SemesterForm from '../components/schedule/SemesterForm.vue'
import ScheduleExport from '../components/schedule/ScheduleExport.vue'
import ImportPreview from '../components/schedule/ImportPreview.vue'
const store = useScheduleStore()
const current = computed(() => getWeekIndex(new Date(), store.semester.startDate))
const week = ref(Math.max(1, Math.min(store.semester.totalWeeks, current.value)))
const mode = ref<'week' | 'day'>('week')
const modal = ref<'course' | 'semester' | 'import' | 'export' | ''>('')
const editing = ref<Course>()
const titles = {
  course: '课程信息',
  semester: '学期设置',
  import: '文本课表导入',
  export: '导出课表',
}
function openCourse(course?: Course) {
  editing.value = course
  modal.value = 'course'
}
function save(course: Course) {
  store.saveCourse(course)
  modal.value = ''
  toast('课程已保存')
}
function saveSemester(value: SemesterConfig) {
  store.saveSemester(value)
  week.value = Math.min(week.value, value.totalWeeks)
  modal.value = ''
  toast('学期设置已保存')
}
function importCourses(courses: Course[]) {
  courses.forEach((course) => store.saveCourse(course))
  modal.value = ''
  toast('已导入 ' + courses.length + ' 门课')
}
function remove() {
  if (!editing.value || !window.confirm('从本学期删除「' + editing.value.name + '」的所有时段？'))
    return
  store.removeCourse(editing.value.id)
  modal.value = ''
  toast('课程已删除')
}
</script>
<template>
  <main class="page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">学期安排</p>
        <h1>课程表</h1>
      </div>
      <button class="btn primary" @click="openCourse()">＋ 添加课程</button>
    </header>
    <div class="week-bar">
      <div class="toolbar">
        <button class="btn" :disabled="week === 1" aria-label="上一周" @click="week--">‹</button>
        <label>
          <span class="sr">查看周次</span>
          <select v-model.number="week">
            <option v-for="n in store.semester.totalWeeks" :key="n" :value="n">
              第 {{ n }} 周
            </option>
          </select>
        </label>
        <button
          class="btn"
          :disabled="week === store.semester.totalWeeks"
          aria-label="下一周"
          @click="week++"
        >
          ›
        </button>
        <button
          v-if="current >= 1 && current <= store.semester.totalWeeks"
          class="btn"
          @click="week = current"
        >
          本周
        </button>
        <label class="mode">
          <span class="sr">课表视图</span>
          <select v-model="mode">
            <option value="week">周视图</option>
            <option value="day">日视图</option>
          </select>
        </label>
      </div>
      <div class="toolbar">
        <button class="btn" @click="modal = 'semester'">学期设置</button>
        <button class="btn" @click="modal = 'import'">文本导入</button>
        <button class="btn" @click="modal = 'export'">导出课表</button>
      </div>
    </div>
    <TimetableGrid :week="week" :mode="mode" @select="openCourse" />
    <section class="panel courses">
      <h2>
        本学期课程
        <small>{{ store.courses.length }}</small>
      </h2>
      <div class="course-list">
        <button
          v-for="course in store.courses"
          :key="course.id"
          class="course"
          :style="{ borderColor: course.color }"
          @click="openCourse(course)"
        >
          <strong>{{ course.name }}</strong>
          <span>{{ course.teacher || '教师待定' }} · {{ course.location || '地点待定' }}</span>
        </button>
      </div>
      <p v-if="!store.courses.length">
        本学期还没有课程。
        <button class="btn" @click="openCourse()">添加第一门课</button>
      </p>
    </section>
    <BaseModal v-if="modal" :title="titles[modal]" @close="modal = ''">
      <template v-if="modal === 'course'">
        <CourseForm :course="editing" @save="save" @cancel="modal = ''" />
        <button v-if="editing" class="btn danger" @click="remove">删除整门课程</button>
      </template>
      <SemesterForm v-else-if="modal === 'semester'" @save="saveSemester" @cancel="modal = ''" />
      <ImportPreview v-else-if="modal === 'import'" @save="importCourses" />
      <ScheduleExport v-else :week="week" />
    </BaseModal>
  </main>
</template>
<style scoped>
.week-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.courses {
  margin-top: 1rem;
}
.course-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: 0.65rem;
}
.course {
  display: grid;
  gap: 0.3rem;
  text-align: left;
  cursor: pointer;
  background: #f5f7f1;
  color: #344c39;
  padding: 0.7rem;
  border: 1px solid #d8dfd4;
  border-left: 4px solid;
  border-radius: 6px;
}
.course span {
  font-size: 0.8rem;
}
.danger {
  margin-top: 1rem;
  color: #8b3a2a;
}
@media (max-width: 850px) {
  .mode {
    display: none;
  }
}
</style>
