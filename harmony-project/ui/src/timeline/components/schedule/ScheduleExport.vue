<!-- 文本按全学期展开，图片按所选周生成独立尺寸的排版后再渲染。 -->
<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { buildCsv, buildIcs } from '../../core/export'
import { useScheduleStore } from '../../stores/schedule'
import { toast } from '../../../shell/services/toast'
import { downloadBlob } from '../../../shell/services/download'
import { weekdays } from '../../core/courseValidation'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'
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
function clock(index: number, end = false) {
  const p = store.semester.periods.find((row) => row.index === index)
  return (end ? p?.end : p?.start) ?? ''
}
function showError(cause: unknown) {
  if (cause instanceof Error && cause.name === 'AbortError') return
  error.value = cause instanceof Error ? cause.message : '导出失败，请重试'
}
async function exportText(format: 'csv' | 'ics') {
  if (busy.value) return
  error.value = ''
  if (
    format === 'ics' &&
    withAlarm.value &&
    (!Number.isInteger(alarm.value) || alarm.value < 0 || alarm.value > 1440)
  ) {
    error.value = '提醒时间须为 0 至 1440 分钟的整数'
    return
  }
  busy.value = true
  try {
    const content =
      format === 'csv'
        ? buildCsv(store.courses, store.semester)
        : buildIcs(store.semester, store.courses, {
            alarmMinutes: withAlarm.value ? alarm.value : undefined,
          })
    await downloadBlob(
      new Blob([content], {
        type: format === 'csv' ? 'text/csv;charset=utf-8' : 'text/calendar;charset=utf-8',
      }),
      'MindGap-课程表.' + format,
    )
    toast(format === 'ics' ? '日历文件已导出' : '表格已导出', { tone: 'success' })
  } catch (cause) {
    showError(cause)
  } finally {
    busy.value = false
  }
}
const rendering = ref(false)
async function image(isWallpaper: boolean) {
  if (busy.value) return
  busy.value = true
  rendering.value = true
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
    await downloadBlob(
      blob,
      'MindGap-第' + props.week + '周课表' + (isWallpaper ? '-壁纸' : '') + '.png',
    )
    toast('课表图片已导出', { tone: 'success' })
  } catch (cause) {
    showError(cause)
  } finally {
    rendering.value = false
    busy.value = false
  }
}
</script>
<template>
  <section class="exports">
    <p v-if="!store.courses.length" class="empty-note">课表里还没有课程，先添加课程再导出。</p>
    <div class="option">
      <span class="icon"><StudyIcon name="schedule" :size="20" /></span>
      <div class="text">
        <b>导入手机或电脑日历（.ics）</b>
        <p>整个学期的每一节课都会出现在系统日历里，支持单双周。</p>
        <label class="check small">
          <input v-model="withAlarm" type="checkbox" />
          上课前
          <input
            v-model.number="alarm"
            class="alarm"
            type="number"
            min="0"
            max="1440"
            :disabled="!withAlarm"
            aria-label="提前提醒的分钟数"
          />
          分钟提醒
        </label>
      </div>
      <button
        class="btn primary"
        :disabled="busy || !store.courses.length"
        @click="exportText('ics')"
      >
        导出
      </button>
    </div>
    <div class="option">
      <span class="icon"><StudyIcon name="rows" :size="20" /></span>
      <div class="text">
        <b>表格（.csv）</b>
        <p>可以用 Excel 或 WPS 打开、打印。</p>
      </div>
      <button class="btn" :disabled="busy || !store.courses.length" @click="exportText('csv')">
        导出
      </button>
    </div>
    <div class="option">
      <span class="icon"><StudyIcon name="grid" :size="20" /></span>
      <div class="text">
        <b>第 {{ week }} 周课表图片</b>
        <p>横版适合电脑和分享，竖版尺寸 1080×2400，可以设为手机壁纸。</p>
      </div>
      <div class="toolbar">
        <button class="btn" :disabled="busy || !store.courses.length" @click="image(false)">
          横版
        </button>
        <button class="btn" :disabled="busy || !store.courses.length" @click="image(true)">
          手机壁纸
        </button>
      </div>
    </div>
    <p v-if="busy" role="status" class="small muted">正在导出课表…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <Teleport to="body">
      <div v-if="rendering" class="staging" aria-hidden="true">
        <div ref="artwork" class="artwork" :class="{ wallpaper }">
          <h1>MindGap · 第 {{ week }} 周课表</h1>
          <div class="days">
            <section v-for="day in days" :key="day.name">
              <h2>{{ day.name }}</h2>
              <div
                v-for="item in day.rows"
                :key="item.course.id + '-' + item.row.startPeriod"
                class="lesson"
                :style="{ borderLeftColor: item.course.color }"
              >
                <strong>{{ item.course.name }}</strong>
                <span>
                  {{ clock(item.row.startPeriod) }}–{{ clock(item.row.endPeriod, true) }}　{{
                    item.course.location || ''
                  }}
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
/* conventions-allow: color —— 导出的图片固定使用浅色纸面配色，不随界面主题变化 */
.exports {
  display: grid;
  gap: 0.6rem;
}
.empty-note {
  padding: 0.6rem 0.8rem;
  border-radius: var(--r-md);
  background: var(--warning-soft);
  color: var(--warning);
  font-size: 0.88rem;
}
.option {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.85rem;
  align-items: center;
  padding: 0.85rem 0.95rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
}
.option .icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--pine-soft);
  color: var(--pine);
}
.option .text {
  display: grid;
  gap: 0.15rem;
}
.option p {
  color: var(--muted);
  font-size: 0.84rem;
}
.alarm {
  width: 4.2rem !important;
  min-height: 30px !important;
  padding: 0.15rem 0.4rem !important;
}
@media (max-width: 520px) {
  .option {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.5rem 0.7rem;
    padding: 0.75rem;
  }
  .option .text {
    display: contents;
  }
  .option .icon {
    width: 32px;
    height: 32px;
  }
  .option p,
  .option .check,
  .option > .btn,
  .option > .toolbar {
    grid-column: 1 / -1;
  }
  .option .toolbar .btn {
    flex: 1;
  }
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
  border-top: 6px solid #1f5b4a;
  background: #eef2ec;
  border-radius: 10px;
  padding: 16px;
}
.days h2 {
  margin: 0 0 16px;
  font-size: 32px;
}
.lesson {
  display: grid;
  gap: 4px;
  margin-top: 12px;
  padding: 10px 14px;
  border-left: 8px solid #2f7d62;
  border-radius: 6px;
  background: #ffffff;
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
