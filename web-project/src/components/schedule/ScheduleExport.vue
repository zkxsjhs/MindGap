<!-- 文本按全学期展开，图片按所选周生成独立尺寸的排版后再渲染。 -->
<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { buildCsv, buildIcs } from '../../core/export'
import { useScheduleStore } from '../../stores/schedule'
import { toast } from '../../services/toast'
import { weekdays } from '../../core/validate/course'
const props = defineProps<{ week: number }>()
const store = useScheduleStore()
const alarm = ref(10)
const withAlarm = ref(true)
const busy = ref(false)
const error = ref('')
const artwork = ref<HTMLDivElement>()
const wallpaper = ref(false)
const days = computed(() =>
  weekdays.map((name, index) => ({
    name,
    rows: store.courses
      .flatMap((course) =>
        course.sessions
          .filter((row) => row.dayOfWeek === index + 1 && row.weeks.includes(props.week))
          .map((row) => ({ course, row })),
      )
      .sort((a, b) => a.row.startPeriod - b.row.startPeriod),
  })),
)
function download(blob: Blob, ext: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = '知台-课程表.' + ext
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function exportText(format: 'csv' | 'ics') {
  error.value = ''
  if (
    format === 'ics' &&
    withAlarm.value &&
    (!Number.isInteger(alarm.value) || alarm.value < 0 || alarm.value > 1440)
  ) {
    error.value = '提醒时间须为 0 至 1440 分钟的整数'
    return
  }
  const content =
    format === 'csv'
      ? buildCsv(store.courses, store.semester)
      : buildIcs(store.semester, store.courses, {
          alarmMinutes: withAlarm.value ? alarm.value : undefined,
        })
  download(
    new Blob([content], {
      type: format === 'csv' ? 'text/csv;charset=utf-8' : 'text/calendar;charset=utf-8',
    }),
    format,
  )
  toast('已生成课表文件')
}
async function image(isWallpaper: boolean) {
  if (busy.value) return
  busy.value = true
  wallpaper.value = isWallpaper
  error.value = ''
  try {
    await nextTick()
    if (!artwork.value) throw new Error('课表排版未就绪')
    const { default: html2canvas } = await import('html2canvas')
    if (artwork.value.scrollHeight > artwork.value.clientHeight + 1 && isWallpaper)
      throw new Error('该周课程太多，壁纸放不下，请选择周视图')
    const canvas = await html2canvas(artwork.value, {
      scale: 1,
      backgroundColor: '#fafaf2',
      logging: false,
      windowWidth: 2200,
    })
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((value) =>
        value ? resolve(value) : reject(new Error('图片生成失败，请重试')),
      ),
    )
    download(blob, 'png')
    toast('课表图片已生成')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '图片导出失败，请重试'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="exports">
    <div class="toolbar">
      <label>
        <input v-model="withAlarm" type="checkbox" />
        日历提醒
      </label>
      <label v-if="withAlarm">
        提前分钟数
        <input v-model.number="alarm" type="number" min="0" max="1440" />
      </label>
    </div>
    <button class="btn" @click="exportText('ics')">导出全学期日历 .ics</button>
    <button class="btn" @click="exportText('csv')">导出全学期 CSV</button>
    <button class="btn" :disabled="busy" @click="image(false)">第 {{ week }} 周横版图片</button>
    <button class="btn" :disabled="busy" @click="image(true)">第 {{ week }} 周手机壁纸</button>
    <p v-if="busy" role="status">正在排版课表…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <Teleport to="body">
      <div v-if="busy" class="staging" aria-hidden="true">
        <div ref="artwork" class="artwork" :class="{ wallpaper }">
          <h1>知台 · 第 {{ week }} 周课表</h1>
          <div class="days">
            <section v-for="day in days" :key="day.name">
              <h2>{{ day.name }}</h2>
              <div
                v-for="item in day.rows"
                :key="item.course.id + '-' + item.row.startPeriod"
                class="lesson"
              >
                <strong>{{ item.course.name }}</strong>
                <span>
                  {{ item.row.startPeriod }}–{{ item.row.endPeriod }} 节 ·
                  {{ item.course.location || '待定教室' }}
                </span>
              </div>
              <p v-if="!day.rows.length">无课</p>
            </section>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>
<style scoped>
.exports {
  display: grid;
  gap: 0.7rem;
}
.exports .toolbar label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.exports input[type='number'] {
  width: 5rem;
}
.staging {
  position: fixed;
  left: -11000px;
  top: 0;
  pointer-events: none;
}
.artwork {
  box-sizing: border-box;
  width: 1920px;
  min-height: 1080px;
  padding: 54px 42px;
  background: #fafaf2;
  color: #223f31;
}
.artwork h1 {
  font-size: 58px;
  margin: 0 0 38px;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 12px;
}
.days section {
  min-width: 0;
  overflow-wrap: anywhere;
  border-top: 5px solid #749780;
  background: #eef2e8;
  padding: 16px;
}
.days h2 {
  margin: 0 0 16px;
  font-size: 32px;
}
.lesson {
  display: grid;
  gap: 4px;
  padding: 14px 0;
  border-top: 1px solid #c6d7c6;
}
.lesson strong {
  font-size: 28px;
}
.lesson span,
.days p {
  font-size: 23px;
}
.wallpaper {
  width: 1080px;
  height: 2400px;
  padding: 64px;
}
.wallpaper .days {
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
}
.wallpaper .days section {
  padding: 20px 26px;
}
.wallpaper .lesson {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
}
.wallpaper .lesson > * {
  max-width: 100%;
}
.wallpaper .lesson strong,
.wallpaper .lesson span {
  font-size: 30px;
}
</style>
