<!-- 最近 7 天或 30 天的专注时长柱状图（ECharts），颜色跟随浅色 / 深色主题，卸载时释放图表资源。 -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { use, init, type EChartsType } from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { FocusSession } from '../../../shell/types/models'
import { lastDays } from '../../core/stats'
import { useNow } from '../../composables/useNow'
import { dateKey } from '../../core/scheduleDates'
import { useSettingsStore } from '../../../shell/stores/settings'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'
use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

const props = defineProps<{ sessions: FocusSession[] }>()
const settings = useSettingsStore()
const range = ref<7 | 30>(7)
const element = ref<HTMLDivElement>()
let chart: EChartsType | undefined
let observer: ResizeObserver | undefined
const now = useNow(30_000)
const day = computed(() => dateKey(now.value))
const days = computed(() => lastDays(props.sessions, range.value, Date.parse(day.value)))
const total = computed(() => days.value.reduce((sum, d) => sum + d.minutes, 0))
const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

// 柱子用番茄红到晨光橙的竖向渐变，今天那一根用荧光笔黄
const gradient = (top: string, bottom: string) => ({
  type: 'linear' as const,
  x: 0,
  y: 0,
  x2: 0,
  y2: 1,
  colorStops: [
    { offset: 0, color: css(top) },
    { offset: 1, color: css(bottom) },
  ],
})

function draw() {
  if (!chart) return
  const today = days.value.length - 1
  const past = gradient('--tone-focus', '--tone-today')
  chart.setOption(
    {
      animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      animationDuration: 420,
      grid: { top: 12, left: 34, right: 6, bottom: 22 },
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: number) => v + ' 分钟',
        backgroundColor: css('--surface'),
        borderColor: css('--line'),
        textStyle: { color: css('--ink') },
      },
      xAxis: {
        type: 'category',
        data: days.value.map((d) => Number(d.day.slice(5, 7)) + '/' + Number(d.day.slice(8, 10))),
        axisLine: { lineStyle: { color: css('--line') } },
        axisTick: { show: false },
        axisLabel: { color: css('--muted'), fontSize: 11, interval: range.value === 7 ? 0 : 4 },
      },
      yAxis: {
        type: 'value',
        minInterval: total.value < 20 ? 1 : 10,
        min: 0,
        max: total.value ? undefined : 10,
        splitLine: { lineStyle: { color: css('--line'), type: 'dashed' } },
        axisLabel: { color: css('--muted'), fontSize: 11 },
      },
      series: [
        {
          name: '专注',
          type: 'bar',
          barMaxWidth: range.value === 7 ? 26 : 12,
          data: days.value.map((d, i) => ({
            value: d.minutes,
            itemStyle: {
              color: i === today ? css('--marker') : past,
              borderRadius: [4, 4, 0, 0],
            },
          })),
        },
      ],
    },
    true,
  )
}
onMounted(() => {
  if (!element.value) return
  chart = init(element.value)
  draw()
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(element.value)
})
watch([days, () => settings.theme], () => requestAnimationFrame(draw))
onUnmounted(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>
<template>
  <section class="card">
    <div class="card-head">
      <h2>
        <span class="tile" data-tone="today"><StudyIcon name="clock" :size="16" /></span>
        专注时长
      </h2>
      <div class="seg" role="group" aria-label="统计范围">
        <button :aria-pressed="range === 7" @click="range = 7">7 天</button>
        <button :aria-pressed="range === 30" @click="range = 30">30 天</button>
      </div>
    </div>
    <p class="small muted">
      最近 {{ range }} 天共 {{ total }} 分钟{{ days.at(-1)?.minutes ? '，黄色代表今天' : '' }}。
    </p>
    <div
      ref="element"
      class="chart"
      role="img"
      :aria-label="
        '最近 ' +
        range +
        ' 天专注时长：' +
        days.map((d) => d.day.slice(5) + ' ' + d.minutes + ' 分钟').join('，')
      "
    ></div>
  </section>
</template>
<style scoped>
.chart {
  height: 190px;
  width: 100%;
  margin-top: 0.4rem;
}
</style>
