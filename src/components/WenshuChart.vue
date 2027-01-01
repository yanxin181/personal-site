<script setup lang="ts">
import { computed } from 'vue'
import { dailyChanges, type compareCompanies } from '../data/wenshu'

const props = defineProps<{
  data: ReturnType<typeof compareCompanies>
  mode: 'overview' | 'price' | 'bar' | 'line'
}>()

const overview = computed(() => props.mode === 'overview')
const daily = computed(() => props.mode === 'bar' || props.mode === 'line')
const layout = computed(() => {
  if (overview.value) return { width: 480, height: 215, bottom: 111, ticks: [90, 95, 100, 105, 110, 115, 120] }
  return { width: 330, height: 160, bottom: 135, ticks: daily.value ? [-3, -2, -1, 0, 1, 2, 3] : [92, 96, 100, 104, 108, 112] }
})
const dates = computed(() => props.data.dates.length === 30 ? [0, 5, 10, 15, 20, 25, 29] : [0, 3, 6, 9])
const step = computed(() => (layout.value.width - 62) / (props.data.dates.length - 1))
const barWidth = computed(() => Math.min(10, step.value * .38))

// 柱组中心和折线共用日期坐标，缩短查询区间后两张图仍逐日对齐。
function x(day: number) { return 42 + day * step.value }
function y(value: number) {
  const { ticks, bottom } = layout.value
  return bottom - (value - ticks[0]) / (ticks[ticks.length - 1] - ticks[0]) * (bottom - 10)
}
function volumeY(volume: number) { return 190 - volume / 1200 * 60 }

const series = computed(() => props.data.companies.map((company, i) => {
  const line = daily.value ? dailyChanges[i] : company.prices
  const base = overview.value ? volumeY(0) : y(0)
  const bars = overview.value ? company.volumes.map(volumeY) : line.map(y)
  return {
    name: company.name,
    points: line.map((value, day) => x(day) + ',' + y(value)).join(' '),
    bars: bars.map((top, day) => ({
      x: x(day) + (i === 0 ? -barWidth.value - .4 : .4),
      y: Math.min(top, base),
      height: Math.abs(base - top),
    })),
  }
}))
const label = computed(() => {
  if (overview.value) return '相对股价折线图（首日为 100）和成交量柱状图（万股）'
  if (daily.value) return '每日涨跌幅' + (props.mode === 'bar' ? '柱状图' : '折线图')
  return '相对股价折线图（首日为 100）'
})
</script>

<template>
  <svg class="wenshu-plot" :class="{ small: !overview }" :viewBox="'0 0 ' + layout.width + ' ' + layout.height"
       role="img" :aria-label="'A、B 公司近 ' + data.dates.length + ' 个交易日' + label">
    <g v-for="value in layout.ticks" :key="value">
      <line x1="30" :x2="layout.width - 6" :y1="y(value)" :y2="y(value)" :class="{ baseline: value === (daily ? 0 : 100) }" />
      <text x="24" :y="y(value) + 4" text-anchor="end">{{ value }}{{ daily ? '%' : '' }}</text>
    </g>
    <template v-if="overview">
      <g v-for="volume in [0, 600, 1200]" :key="volume">
        <line x1="30" x2="474" :y1="volumeY(volume)" :y2="volumeY(volume)" :class="{ baseline: !volume }" />
        <text x="24" :y="volumeY(volume) + 4" text-anchor="end">{{ volume }}</text>
      </g>
    </template>
    <g v-for="item in series" :key="item.name" :class="'series-' + item.name">
      <polyline v-if="mode !== 'bar'" :points="item.points" />
      <template v-if="overview || mode === 'bar'">
        <rect v-for="(bar, day) in item.bars" :key="day" v-bind="bar" :width="barWidth" rx=".8" />
      </template>
    </g>
    <text v-for="day in dates" :key="day" :x="x(day)" :y="layout.height - 5" text-anchor="middle">{{ data.dates[day] }}</text>
  </svg>
</template>

<style scoped>
.wenshu-plot { display: block; width: 100%; overflow: visible }
text { fill: #475473; font: 12px Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: 0 }
.small text { font-size: 13px }
line { stroke: #ced4e1; stroke-dasharray: 3 4 }
.baseline { stroke: #b3bccc; stroke-dasharray: none }
.series-A { color: #315cc0 }
.series-B { color: #df8713 }
polyline { fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round }
rect { fill: currentColor; opacity: .58 }
</style>
