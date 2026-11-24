<!-- 学期从周一计算，变更校验覆盖既有课程的周次和节次。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useScheduleStore } from '../../stores/schedule'
import type { SemesterConfig } from '../../types/models'
const emit = defineEmits<{ save: [semester: SemesterConfig]; cancel: [] }>()
const store = useScheduleStore()
const startDate = ref(store.semester.startDate)
const totalWeeks = ref(store.semester.totalWeeks)
const periods = ref(store.semester.periods.map((row) => ({ ...row })))
const dirty = ref(false)
const error = computed(() => {
  if (!startDate.value || new Date(startDate.value + 'T12:00:00').getDay() !== 1)
    return '请选择作为第一周起点的周一'
  if (!Number.isInteger(totalWeeks.value) || totalWeeks.value < 1 || totalWeeks.value > 52)
    return '总周数须为 1 到 52 的整数'
  if (
    store.courses.some((course) =>
      course.sessions.some((row) => row.weeks.some((week) => week > totalWeeks.value)),
    )
  )
    return '现有课程超出设置的总周数，请先调整课程'
  for (const [index, period] of periods.value.entries()) {
    if (!period.start || !period.end || period.start >= period.end)
      return '第 ' + period.index + ' 节结束时间须晚于开始时间'
    if (index > 0 && period.start < periods.value[index - 1].end)
      return '第 ' + period.index + ' 节与上一节时间重叠'
  }
  return ''
})
function save() {
  dirty.value = true
  if (!error.value)
    emit('save', {
      startDate: startDate.value,
      totalWeeks: totalWeeks.value,
      periods: periods.value.map((item) => ({ ...item })),
    })
}
</script>
<template>
  <form class="form" @submit.prevent="save" @input="dirty = true">
    <label>
      学期首个周一
      <input v-model="startDate" type="date" />
    </label>
    <label>
      学期周数
      <input v-model.number="totalWeeks" type="number" min="1" max="52" />
    </label>
    <fieldset v-for="period in periods" :key="period.index">
      <legend>第 {{ period.index }} 节</legend>
      <label>
        开始
        <input v-model="period.start" type="time" />
      </label>
      <label>
        结束
        <input v-model="period.end" type="time" />
      </label>
    </fieldset>
    <p v-if="dirty && error" role="alert">{{ error }}</p>
    <div class="toolbar">
      <button class="btn primary">保存学期</button>
      <button class="btn" type="button" @click="emit('cancel')">取消</button>
    </div>
  </form>
</template>
<style scoped>
.form,
.form label {
  display: grid;
  gap: 0.4rem;
}
.form {
  gap: 0.75rem;
}
fieldset {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
}
fieldset label {
  flex: 1 1 6rem;
  min-width: 0;
}
</style>
