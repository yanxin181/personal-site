<script setup lang="ts">
import { computed, ref } from 'vue'
import type { resumeProjects } from '../data/resumeProjects'
import { compareCompanies } from '../data/wenshu'
import WenshuChart from './WenshuChart.vue'

defineProps<{ example: Extract<typeof resumeProjects[number], { id: 'chart' }>['example'] }>()

const short = ref(false)
const data = computed(() => compareCompanies(short.value ? 10 : 30))
const gap = computed(() => (data.value.companies[0].change - data.value.companies[1].change).toFixed(2))
</script>

<template>
  <section class="wenshu-demo" aria-label="双公司对比示例">
    <div class="owl"><img src="/textures/resume/wenshu-owl.png" width="1199" height="1312" alt=""></div>
    <div class="exchange">
      <div class="question">
        <svg width="17" height="25" viewBox="0 0 17 25" aria-hidden="true">
          <path d="M-1 1H2Q5 11 16 15Q10 21 1 23H-1" fill="#e0e6f7"/>
          <path d="M2 1Q5 11 16 15Q10 21 1 23" stroke="#9eaace" fill="none"/>
        </svg>
        <p>{{ example.question[0] }}<br>{{ example.question[1] }}</p>
      </div>
      <div id="wenshu-answer" class="answer">
        <svg class="tail" width="21" height="29" viewBox="0 0 21 29" aria-hidden="true">
          <path d="M20.5 1Q17 10 1 12Q9 21 20.5 27L22 27L22 1" fill="#fffdf6"/>
          <path d="M19 1Q16 10 1 12Q9 22 19 27" stroke="#d4aa69" fill="none"/>
        </svg>
        <div class="chart-title">
          <strong>A、B 公司 · 近 {{ data.dates.length }} 个交易日</strong>
          <small>模拟数据</small>
        </div>
        <div class="legend">
          <span>A 公司</span><span>B 公司</span>
          <span class="units">相对股价（首日为 100）· 成交量（万股）</span>
        </div>
        <WenshuChart :key="data.dates.length" mode="overview" :data="data" />
        <p class="summary" aria-live="polite" aria-atomic="true">
          近 {{ data.dates.length }} 个交易日，<template v-for="company in data.companies" :key="company.name">{{ company.name }} 公司{{ company.change >= 0 ? '上涨' : '下跌' }} <b>{{ Math.abs(company.change).toFixed(2) }}%</b>，</template><br>
          A 公司涨幅高出 <b>{{ gap }}</b> 个百分点。
        </p>
      </div>
      <button type="button" class="follow" aria-controls="wenshu-answer" @click="short = !short">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4L2 9L8 14V10C13 10 16 12 18 16Q18 6 8 6Z"/></svg>
        {{ short ? '回到近 30 个交易日' : '试着追问「' + example.followUps[0] + '」' }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.wenshu-demo {
  flex: 1;
  display: grid;
  grid-template-columns: 32% 66%;
  gap: 2%;
  align-items: center;
  margin-block: .8em .45em;
}
.owl { position: relative; pointer-events: none }
.owl img { width: 110%; height: auto; display: block; position: relative; left: -9%; transform: translateY(7%) }
.exchange { display: flex; flex-direction: column; align-items: end; min-width: 0 }
.question {
  position: relative;
  max-width: 96%;
  margin-right: 2%;
  padding: .72em 1.18em;
  border-radius: 1.4em;
  background: #e0e6f7;
  border: 1px solid #9eaace;
  box-shadow: 1px 2px .1em #6b5f9212;
}
.question svg { position: absolute; right: -15.5px; top: 46% }
.question p { color: #172854; line-height: 1.7; font-size: 1.07em; letter-spacing: .015em; text-wrap: pretty }
.answer {
  width: 100%;
  position: relative;
  margin-top: 1.1em;
  padding: .95em 1.16em .86em;
  background: #fffdf6;
  border-radius: 1.22em;
  border: 1px solid #d4aa69;
  box-shadow: .16em .24em .6em #a8611614;
}
.tail { position: absolute; left: -19.5px; top: 1.45em }
.chart-title, .legend, .legend span, .exchange .follow { display: flex; align-items: center }
.chart-title { justify-content: space-between; font-size: 1.07em; letter-spacing: .025em }
.chart-title small { color: #836648; font-size: .75em }
.legend { margin: .7em 0 .6em; gap: 1.2em; color: #34466b; font-size: .79em; flex-wrap: wrap }
.legend span:not(.units)::before { content: ''; width: 1.45em; height: 3px; margin-right: .45em; background: #315cc0; border-radius: 2px }
.legend span:nth-child(2)::before { background: #df8713 }
.units { margin-left: auto; color: #585f75; font-size: .95em }
.answer .summary {
  border-top: 1px solid #ddcdb88a;
  margin-top: .72em;
  padding-top: .64em;
  font-size: .94em;
  color: #152952;
  line-height: 1.6;
  font-variant-numeric: lining-nums;
}
.summary b { white-space: nowrap }
.summary b:first-child { color: #244ead }
.summary b:nth-child(2) { color: #a45300 }
.exchange .follow {
  color: #8c511a;
  gap: .45em;
  min-height: 36px;
  margin: .35em 0 -.25em;
  font-size: .9em;
  text-decoration: underline;
  text-decoration-color: #bf8047a1;
  text-underline-offset: .34em;
}
.follow svg { width: 1.18em; fill: none; stroke: currentColor; stroke-width: 1.35; stroke-linejoin: round }
.exchange .follow:hover { color: #66360e; text-decoration-color: currentColor }
@media (prefers-reduced-motion: no-preference) {
  .answer .wenshu-plot { animation: reveal .3s ease-out }
  @keyframes reveal { from { opacity: .25; transform: translateY(3px) } }
}
@container (height < 50em) {
  .wenshu-demo { margin-block: .25em 0 }
  .answer { margin-top: .8em; padding-block: .65em }
  .question { padding-block: .55em }
  .legend { margin-block: .48em }
  .answer .summary { margin-top: .48em; padding-top: .44em }
}
@container (height < 47.8em) and (width > 565px) {
  .wenshu-demo { margin-block: .15em 0 }
  .question { padding-block: .42em }
  .answer { margin-top: .7em }
  .exchange .follow { margin-block: .12em -.5em }
}
@container (height < 45em) and (width > 565px) {
  .answer { padding-block: .55em }
  .legend { margin-block: .28em }
  .question p { font-size: 1em }
  .answer .summary { padding-top: .36em; line-height: 1.48 }
}
@container (height < 43.5em) and (width > 565px) {
  .wenshu-demo { grid-template-columns: 36% 62% }
  .exchange .follow { min-height: 32px }
}
@media (max-width: 700px) {
  .wenshu-demo { grid-template-columns: 1fr; gap: .7em }
  .owl img { width: 10em; left: 0; margin: auto; transform: none }
  .exchange { padding-inline: 3% }
  .question br { display: none }
  .answer { padding-inline: .85em }
  .legend { gap: .45em 1em }
  .units { flex-basis: 100% }
  .answer .summary br { display: none }
}
</style>
