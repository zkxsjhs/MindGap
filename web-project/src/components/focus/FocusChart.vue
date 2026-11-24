<!-- 按学习者的本地日历统计最近七天时长，卸载时释放图表资源。 -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { use, init, type EChartsType } from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { FocusSession } from '../../types/models'
use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])
const props = defineProps<{ sessions: FocusSession[] }>()
const element = ref<HTMLDivElement>()
let chart: EChartsType | undefined
let observer: ResizeObserver | undefined
const week = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - 6 + index)
    const total = props.sessions
      .filter((item) => new Date(item.endedAt).toDateString() === date.toDateString())
      .reduce((sum, item) => sum + item.actualSeconds, 0)
    return { day: date.getMonth() + 1 + '/' + date.getDate(), minutes: Math.round(total / 60) }
  }),
)
function draw() {
  chart?.setOption({
    animation: false,
    grid: { top: 15, left: 35, right: 15, bottom: 25 },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: week.value.map((row) => row.day) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        name: '分钟',
        type: 'bar',
        data: week.value.map((row) => row.minutes),
        barMaxWidth: 32,
        itemStyle: { color: '#568366', borderRadius: [5, 5, 0, 0] },
      },
    ],
  })
}
onMounted(() => {
  if (!element.value) return
  chart = init(element.value)
  draw()
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(element.value)
})
watch(week, draw)
onUnmounted(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>
<template>
  <section class="panel">
    <h2>近七天专注时长</h2>
    <div
      ref="element"
      class="chart"
      role="img"
      :aria-label="week.map((day) => day.day + '专注' + day.minutes + '分钟').join('，')"
    ></div>
  </section>
</template>
<style scoped>
.chart {
  height: 185px;
  width: 100%;
}
</style>
