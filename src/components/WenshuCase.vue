<script setup lang="ts">
import { computed, ref } from 'vue'
import type { resumeProjects } from '../data/resumeProjects'
import { compareCompanies, dailyChanges } from '../data/wenshu'
import WenshuChart from './WenshuChart.vue'

defineProps<{ project: Extract<typeof resumeProjects[number], { id: 'chart' }> }>()
const fields = [['A、B 公司', '对象'], ['近 30 个交易日', '时间'], ['股价和成交量', '指标']]
const captions = ['折线图 · 查看变化趋势', '柱状图 · 比较指标差异', '环形图 · 展示涨跌占比', '散点图 · 观察量价关系']

// 这里展示三次连续追问后的状态，只更新旁边的小图，保留上方原始问题作为对照。
const sample = compareCompanies(10)
const selected = ref(0)
const modes = ['price', 'bar', 'line'] as const
const mode = computed(() => modes[selected.value])
const values = computed(() => sample.companies.map((company, i) => {
  const change = mode.value === 'price' ? company.change : dailyChanges[i][sample.dates.length - 1]
  return (change >= 0 ? '+' : '−') + Math.abs(change).toFixed(2) + '%'
}))
</script>

<template>
  <section class="wenshu-plan" aria-labelledby="wenshu-plan-name">
    <h4 id="wenshu-plan-name">从一句提问到分析看板</h4>

    <div class="topic">
      <div class="copy">
        <h5><i>01</i>多公司指标对比</h5>
        <p>{{ project.plan.compare }}</p>
      </div>
      <div class="fields">
        <div v-for="[value, label] in fields" :key="label">
          <span>{{ value }}</span>
          <svg viewBox="0 0 22 44" aria-hidden="true"><path d="M12 2Q9 20 12 40M5 32L12 41L18 31"/></svg>
          {{ label }}
        </div>
      </div>
    </div>

    <div class="topic charts">
      <div class="copy">
        <h5><i>02</i>自动生成图表</h5>
        <p>{{ project.plan.charts }}</p>
      </div>
      <div class="samples">
        <figure v-for="(caption, index) in captions" :key="caption">
          <svg viewBox="0 0 132 82" aria-hidden="true">
            <path class="paper" d="M3 4L128 3L129 78L4 79Z"/>
            <path v-if="index < 2" class="guide" d="M15 20H118M15 36H118M15 52H118"/>
            <path v-if="index !== 2" d="M14 13L15 67L119 66"/>
            <g v-if="index === 0">
              <path d="M15 56L36 39L54 48L80 25L94 34L115 15V65H15" fill="#dfe7ff" stroke="none"/>
              <path d="M15 56L36 39L54 48L80 25L94 34L115 15" stroke-width="2.5"/>
              <circle v-for="[x,y] in [[80,25],[115,15]]" :key="x" :cx="x" :cy="y" r="3.5" class="gold"/>
              <path d="M115 -2L116 -11M124 0L131 -8M133 5L141 3" stroke="#de8821" stroke-width="2"/>
            </g>
            <g v-else-if="index === 1">
              <rect v-for="(h,i) in [26,39,25,54,33]" :key="i" :x="23 + i * 19" :y="66 - h" :height="h" width="11" :class="{ gold: i === 3 }" fill="#b7c9f7"/>
            </g>
            <g v-else-if="index === 2" transform="rotate(-90 66 41)" stroke-width="14" stroke-linecap="butt">
              <circle cx="66" cy="41" r="24" stroke="#8facee"/>
              <circle cx="66" cy="41" r="24" stroke="#baaee8" stroke-dasharray="75 160"/>
              <circle cx="66" cy="41" r="24" stroke="#ffc46f" stroke-dasharray="32 160"/>
            </g>
            <g v-else>
              <path d="M10 19L14 12L18 19M112 62L119 66L112 70"/>
              <circle v-for="[x,y] in [[27,56],[39,39],[45,51],[58,32],[67,47],[76,25],[88,40],[95,22],[109,14]]"
                      :key="x" :cx="x" :cy="y" r="3" fill="#bcadeb" stroke="#9084cf"/>
            </g>
          </svg>
          <figcaption>{{ caption }}</figcaption>
        </figure>
      </div>
    </div>

    <div class="topic follow-up">
      <div class="copy">
        <h5><i>03</i>连续追问，调整看板</h5>
        <p>{{ project.plan.follow }}</p>
        <div class="options" role="group" aria-label="切换追问示例">
          <button v-for="(prompt, index) in project.example.followUps" :key="prompt" type="button"
                  :aria-pressed="selected === index" aria-controls="wenshu-result" @click="selected = index">
            <span>“ {{ prompt }} ”</span>
          </button>
        </div>
      </div>
      <figure id="wenshu-result" class="result" aria-live="polite" aria-atomic="true">
        <figcaption>近 10 个交易日{{ mode === 'price' ? '' : ' · 每日涨跌幅' }}</figcaption>
        <WenshuChart :key="mode" :mode="mode" :data="sample" />
        <div class="legend">
          <small v-if="mode !== 'price'">01/30</small>
          <span v-for="(company, i) in sample.companies" :key="company.name">{{ company.name }} 公司 <b>{{ values[i] }}</b></span>
        </div>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.wenshu-plan {
  --sketch: KaiTi, STKaiti, var(--serif);
  margin: 8px 0;
  padding: 24px 5% 0;
  color: var(--ink);
  font-size: clamp(14px, .94em, 15px);
  letter-spacing: .028em;
  background: rgba(255, 254, 251, .86);
  border: 1px solid #d4ac694f;
  box-shadow: 0 2px 7px #6d4c2009, inset 0 0 0 1px #ffffffe8;
  border-radius: 12px;
}
.wenshu-plan h4 {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1.05em;
  font-size: 1.51em;
  letter-spacing: .075em;
  line-height: 1.5;
  margin: 0;
}
h4::before, h4::after {
  content: '';
  height: 1px;
  width: 2.5em;
  background: linear-gradient(to right, transparent, #c69854);
}
h4::after { transform: rotate(180deg) }
.topic {
  display: grid;
  align-items: center;
  grid-template-columns: 46% 50%;
  gap: 4%;
  padding-block: 1.55em;
}
.topic + .topic { border-top: 1px solid #deb98652 }
.topic.charts { grid-template-columns: 52% 42%; gap: 6%; padding-block: 1.85em 1.55em }
.charts .copy { grid-area: 1 / 2 }
.copy h5 { margin: 0 0 .44em; font-size: 1.245em; letter-spacing: .04em; line-height: 1.5 }
.copy h5 i { color: #aa6210; margin-right: .68em; font-family: Georgia, serif; font-variant-numeric: lining-nums }
.copy p { color: #2b3a58; -webkit-text-stroke: 0; line-height: 1.75; text-wrap: balance }
.fields {
  display: flex;
  justify-content: space-evenly;
  gap: .45em;
  text-align: center;
  color: #254481;
  font: 1.05em/1.5 var(--sketch);
  letter-spacing: 0;
  white-space: nowrap;
}
.fields span { display: block; position: relative }
.fields span::after, .options span::after {
  content: '';
  position: absolute;
  inset: 94% -2% auto;
  height: .33em;
  background: #f6b74f78;
  clip-path: polygon(1% 29%, 20% 10%, 70% 1%, 99% 22%, 100% 91%, 58% 81%, 0 100%);
}
.fields div:nth-child(2) span::after { background: #a6bce983 }
.fields div:last-child span::after { background: #b2a2de78 }
.fields svg { display: block; width: 1.15em; margin: .6em auto .46em; stroke: currentColor; stroke-width: 1.5; fill: none }
.samples { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1em .6em; text-align: center; font: .94em/1.5 var(--sketch); letter-spacing: 0 }
figure { margin: 0 }
.samples svg { display: block; width: 78%; max-width: 154px; margin: 0 auto .4em; overflow: visible; stroke: #31569e; fill: none; stroke-width: 1.35; stroke-linejoin: round; stroke-linecap: round }
.samples figure:first-child svg { transform: rotate(-5deg) }
.samples figure:nth-child(2) svg { transform: rotate(2.5deg) }
.samples figure:nth-child(3) svg { transform: rotate(-2deg) }
.samples .paper { fill: #fffefd; filter: drop-shadow(2px 3px #344c9220) }
.samples .gold { stroke: #de9126; fill: #ffc263 }
.samples .guide { stroke: #b6c8ed; stroke-dasharray: 3 4 }
.options { display: grid; justify-items: start; margin-top: .7em; font-family: var(--sketch) }
.options button { min-height: 2.55em; font-size: 1.04em; text-align: left }
.options span { position: relative }
.options span::after { inset: 100% 4% auto; opacity: 0; transition: opacity .2s }
.options button[aria-pressed=true] span::after { opacity: 1 }
.options button:hover { color: #8c511a }
.options button:hover span::after { opacity: .55 }
.result {
  padding: .9em .92em 1.05em;
  border-radius: .78em;
  border: 1px solid #d6a56599;
  background: #fffdfa9c;
  text-align: center;
  font-variant-numeric: lining-nums;
}
.result figcaption { font-size: 1.05em; margin-bottom: .9em; letter-spacing: .045em }
.legend { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-evenly; margin-top: 1em; gap: .3em; font-size: .91em; letter-spacing: 0 }
.legend span::before { content: ''; display: inline-block; width: 1.35em; margin-right: .4em; border-top: 3px solid #315cc0; vertical-align: middle }
.legend span:last-child::before { border-color: #df8713 }
.legend small { color: #605744 }
.legend b { color: #244ead; margin-left: .1em }
.legend span:last-child b { color: #a45300 }
@media (prefers-reduced-motion: no-preference) {
  .result .wenshu-plot { animation: update .24s ease-out }
  @keyframes update { from { opacity: .2; transform: translateY(4px) } }
}
@container (height < 50em) and (width > 565px) {
  .wenshu-plan { padding-top: 18px; margin-block: 2px }
  .topic { padding-block: 1.22em }
  .topic.charts { padding-block: 1.52em 1.22em }
  .samples svg { width: 72% }
  .samples { row-gap: .72em }
  .result { padding-block: .68em .78em }
  .result figcaption { margin-bottom: .6em }
  .legend { margin-top: .65em }
}
@container (max-width: 660px) {
  .fields, .samples { font-size: .88em }
  .copy h5 { font-size: 1.1em }
}
@container (max-width: 565px) {
  .wenshu-plan { padding: 18px 5% 0 }
  .wenshu-plan h4 { font-size: 1.16em; gap: .55em; letter-spacing: .02em }
  h4::before, h4::after { width: 1.4em }
  .topic, .topic.charts { grid-template-columns: 1fr; gap: 1.5em; padding-block: 1.55em }
  .charts .copy { grid-area: auto }
  .samples { gap: 1em .25em; font-size: min(3.9cqw, 14px) }
  .fields { font-size: min(4.3cqw, 15px) }
  .options button { min-height: 44px }
}
</style>
