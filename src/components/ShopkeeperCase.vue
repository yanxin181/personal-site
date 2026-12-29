<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { resumeProjects } from '../data/resumeProjects'

const props = defineProps<{ project: Extract<typeof resumeProjects[number], { id: 'shop' }> }>()

// 用已核对的手册样例演示确认规则。只报数字时，407 可能是 CS407，也可能是 CM407。
const examples = [...props.project.mapping.map(row => row[0]), '407']
const selected = ref(examples[0])
const match = computed(() => props.project.mapping.find(row => row[0] === selected.value))

const results = ref<HTMLElement>()
const progress = ref(1)
let observer: IntersectionObserver | undefined
let frame: number

function currentValue(before: string, value: string) {
  if (progress.value === 1) return value
  const start = parseFloat(before)
  const current = start + (parseFloat(value) - start) * progress.value
  return value.endsWith('%') ? current.toFixed(1) + '%' : String(Math.round(current))
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
  progress.value = 0
  // 结果在第二屏，等读者真正看到时才开始，而不是开信时在屏幕外播放。
  observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .35) return
    observer?.disconnect()
    const start = performance.now()
    function tick(time: number) {
      const t = Math.min(1, Math.max(0, (time - start) / 850))
      progress.value = 1 - (1 - t) ** 3
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }, { threshold: .35 })
  observer.observe(results.value!)
})
onUnmounted(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <section class="shop-case">
    <h4>为什么做智能掌柜？</h4>
    <p>{{ project.problem }}{{ project.solution }}</p>
    <h4>{{ project.question.join('') }}</h4>
    <p><strong>{{ project.evidence }}</strong>{{ project.review }}</p>
    <p>{{ project.decision }}</p>

    <div class="model-map">
      <div class="samples" role="group" aria-label="切换型号写法">
        <span>换个写法试试</span>
        <button v-for="input in examples" :key="input" type="button"
                :aria-pressed="selected === input" @click="selected = input">{{ input }}</button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div :key="selected" class="route">
          <div><small>用户的表达</small><b>{{ selected }}</b></div>
          <svg viewBox="0 0 46 14" aria-hidden="true"><path d="M1 8Q19 4 44 7M36 1L44 7L35 13"/></svg>
          <div><small>识别型号</small><b>{{ match?.[1] ?? '信息不足' }}</b></div>
          <svg viewBox="0 0 46 14" aria-hidden="true"><path d="M1 8Q19 4 44 7M36 1L44 7L35 13"/></svg>
          <div><small>{{ match ? '找到说明书' : '只追问缺少的信息' }}</small>
            <b>{{ match?.[2] ?? '407 前面的字母是什么？' }}</b>
          </div>
        </div>
      </div>
    </div>

    <h4>{{ project.reviewTitle }}</h4>
    <div ref="results" class="project-results">
      <div v-for="result in project.results" :key="result.label">
        <strong :aria-label="result.before + ' 变为 ' + result.value">
          {{ result.before }} <i>→</i> <b>{{ currentValue(result.before, result.value) }}</b>
        </strong>
        <span>{{ result.label }}</span>
      </div>
    </div>
    <p class="review-note">{{ project.note }}</p>

    <aside class="reflection">
      <h4>产品思考</h4>
      <p>{{ project.reflection }}</p>
      <p><strong>{{ project.takeaway }}</strong></p>
    </aside>
  </section>
</template>

<style scoped>
.shop-case { min-height: 100cqh; padding: .65em 0 .35em }
.shop-case h4 { font-size: 1.34em; line-height: 1.55; margin: 1.16em 0 .48em }
.shop-case > h4:first-child { margin-top: .3em }
.shop-case h4::before { content: '✦'; color: var(--gold); margin-right: .52em }
.shop-case p { line-height: 1.85; text-wrap: pretty }
.shop-case p + p { margin-top: .46em }
.shop-case strong { color: var(--ink) }
.model-map {
  margin: 1em 0 1.5em;
  padding: .38em 0 1em;
  border-block: 1px dashed #c3823363;
  background: linear-gradient(90deg, transparent, #fffdf884 30% 70%, transparent);
}
.samples { display: flex; align-items: center; justify-content: center; gap: .92em; flex-wrap: wrap }
.samples span { font-size: .94em; color: #854c21; margin-right: .65em }
.samples button {
  position: relative;
  isolation: isolate;
  padding-inline: .85em;
  color: #3c4f82;
  text-decoration: underline dotted #52679687;
  text-underline-offset: .32em;
}
.samples button::before {
  content: '';
  position: absolute;
  inset: 12% -4%;
  background: #fac66477;
  z-index: -1;
  mask: url('/textures/resume/brush.webp') center / 100% 100%;
  opacity: 0;
}
.samples button[aria-pressed=true] { text-decoration: none; font-weight: bold; color: var(--ink) }
.samples button[aria-pressed=true]::before { opacity: 1 }
.samples button:hover::before { opacity: .58 }
.route {
  display: grid;
  grid-template-columns: 1fr 6% 1fr 6% 1.8fr;
  margin: .74em 0 0;
  align-items: center;
  text-align: center;
}
.route small { display: block; color: #84501f; font-size: .87em; margin-bottom: .48em }
.route svg { width: 100%; fill: none; stroke: #b97925; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6 }
.project-results { display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; margin: .92em 0 .65em }
.project-results div + div { border-left: 1px solid #d4a36099 }
.project-results strong { display: block; font-size: 1.5em; line-height: 1.52; margin-bottom: .36em; font-variant-numeric: tabular-nums lining-nums }
.project-results i { color: #b66918; font-style: normal }
.project-results b { position: relative }
.project-results b::after {
  content: '';
  position: absolute;
  inset: 89% -6% auto;
  height: .23em;
  background: #e69d3d9e;
  clip-path: polygon(0 50%, 35% 5%, 90% 28%, 100% 72%, 44% 52%, 0 100%);
}
.project-results span { font-size: .95em }
.shop-case .review-note { font-size: .86em; text-align: center; color: #725333 }
.reflection {
  position: relative;
  background: linear-gradient(120deg,#fff3caaf, #ffedc470);
  margin: 1.85em 1% .3em;
  padding: 1.05em 1.65em 1.35em;
  border-radius: 2px 6px 2px 4px;
  box-shadow: 1px 3px 7px #9c652622;
}
.reflection::before {
  content: '';
  position: absolute;
  right: 7%;
  top: -.56em;
  width: 6.5em;
  height: 1.52em;
  transform: rotate(6deg);
  background: #a9acde69;
  clip-path: polygon(0 0,100% 0,98% 30%,100% 54%,98% 80%,100% 100%,0 100%,2% 65%,0 43%,2% 26%);
}
.reflection h4 { margin-top: 0; font-size: 1.17em }
.reflection strong { background: linear-gradient(transparent 68%, #f6c56b5c 68%) }
@media (prefers-reduced-motion: no-preference) {
  .route { animation: resolve .32s ease-out }
  .samples button::before { transition: opacity .18s }
  @keyframes resolve { from { transform: translateX(-.45em); opacity: .2 } }
}
/* 较矮的桌面屏先收紧段落间距，保留原字号和按钮点击范围。 */
@container (min-width: 640px) and (height < 49em) {
  .shop-case { padding-block: .35em }
  .shop-case h4 { margin-bottom: .32em }
  .shop-case > h4:not(:first-child) { margin-top: .87em }
  .model-map { margin-block: .7em 1.15em; padding-block: .18em .75em }
  .route { margin-top: .48em }
  .reflection { padding-block: .8em .85em; margin-top: 1.35em }
}
@container (min-width: 640px) and (height < 45.8em) {
  .shop-case p { line-height: 1.61 }
  .shop-case p + p { margin-top: .24em }
  .project-results { margin-block: .48em .35em }
  .project-results strong { margin-bottom: .12em }
  .shop-case > h4:not(:first-child) { margin-top: .72em }
  .model-map { margin-block: .54em .95em; padding-block: .05em .64em }
  .route { margin-top: .2em }
}
@media (max-width: 740px) {
  .shop-case h4 { font-size: 1.16em }
  .samples { gap: .12em }
  .samples span { flex-basis: 100%; text-align: center; margin: .3em 0 }
  .samples button { padding-inline: .52em; font-size: .89em }
  .route { grid-template-columns: 1fr 7% 1fr; gap: .7em 0 }
  .route svg:nth-of-type(2) { display: none }
  .route div:last-child { grid-column: 1/-1 }
  .project-results { grid-template-columns: 1fr; gap: .28em }
  .project-results div { display: flex; flex-direction: row-reverse; align-items: baseline; justify-content: space-between }
  .project-results div + div { border: none }
  .project-results strong { font-size: 1.12em }
  .reflection { padding: 1em }
}
</style>
