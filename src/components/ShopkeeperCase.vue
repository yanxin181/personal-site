<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import type { resumeProjects } from '../data/resumeProjects'

const props = defineProps<{ project: Extract<typeof resumeProjects[number], { id: 'shop' }> }>()

// 保留原句和标点，捕获组让拆分后的奇数项恰好是要强调的检索方式。
const retrievalParts = computed(() => props.project.plan.retrieve.split(/(向量检索|HyDE|知识图谱)/))

// 用已核对的手册样例演示确认规则。只报数字时，407 可能是 CS407，也可能是 CM407。
const examples = [...props.project.mapping, ['407', '待确认', '请问 407 前面的字母是什么？']] as const

const selected = ref(0)
const example = computed(() => examples[selected.value])
const page = ref<HTMLDialogElement>()
const paperScroll = ref<HTMLElement>()
const zoom = ref(false)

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


function openGuide() {
  zoom.value = false
  page.value?.showModal()
  if (paperScroll.value) paperScroll.value.scrollTop = 0
}

async function toggleZoom() {
  zoom.value = !zoom.value
  await nextTick()
  const area = paperScroll.value
  if (!area) return
  // 安装图在手册页面约 2/3 高处，放大后让它留在视野中央。
  area.scrollTop = zoom.value ? area.scrollHeight * .66 - area.clientHeight / 2 : 0
}
</script>

<template>
  <div class="shop-case">
    <section class="shop-solution">
      <h4>为什么做智能掌柜？</h4>
      <p>{{ project.problem }}{{ project.solution }}</p>

      <section class="plan-panel" aria-labelledby="plan-name">
        <h4 id="plan-name">从一句提问到图文回答</h4>
        <div class="topic identify">
          <div class="copy">
            <h5>减少重复追问</h5>
            <p>{{ project.plan.identify }}</p>
          </div>
          <div class="sample-panel">
            <div class="sample-answer" aria-live="polite" aria-atomic="true">
              <div class="pair" :key="selected">
                <i>{{ example[0] }}</i>
                <svg viewBox="0 0 46 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.45" aria-hidden="true"><path d="M2 10Q23 6 43 8M35 1L44 8Q40 9 34 15"/></svg>
                <i class="normalized">
                  {{ example[1] }}
                  <svg viewBox="0 0 114 46" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
                    <path d="M86 5C50 -2 1 8 3 26C4 42 48 46 86 38C117 31 119 12 91 6Q78 3 61 4" stroke-width="1.35"/>
                    <path d="M97 9C120 25 91 38 56 39Q28 41 14 35" stroke-width=".78"/>
                  </svg>
                </i>
              </div>
              <span class="guide-name">{{ example[2] }}</span>
            </div>
            <button class="inline-action" type="button" @click="selected = (selected + 1) % examples.length">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.9 7.5A7.4 7.4 0 0 0 3 8M17 3.2v4.6h-4.5M3.1 12.5A7.4 7.4 0 0 0 17 12M3 16.8v-4.6h4.5"/></svg>
              换个例子
            </button>
          </div>
        </div>

        <div class="topic retrieve">
          <div class="copy">
            <h5>多路检索</h5>
            <p>
              <template v-for="(part, index) in retrievalParts" :key="index">
                <strong v-if="index % 2">{{ part }}</strong>
                <template v-else>{{ part }}</template>
              </template>
            </p>
          </div>
          <img class="retrieval-art" src="/textures/resume/shopkeeper-retrieval.svg" width="268" height="156" alt="">
        </div>

        <div class="topic combine">
          <div class="copy">
            <h5>图文结合</h5>
            <p>{{ project.plan.combine }}</p>
            <button type="button" class="inline-action open-guide" aria-haspopup="dialog" @click="openGuide">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2H12L16 6V18H4V2ZM12 2V7H16M7 10H13M7 13H12"/></svg>
              查看手册原页
            </button>
          </div>
          <button type="button" class="figure-link" aria-label="放大查看华为 MateBook B3-420 用户指南第 11 页" aria-haspopup="dialog" @click="openGuide">
            <span class="mini-page"><img :src="project.example.guide" width="1161" height="1642" alt="用户指南第 11 页"><span></span></span>
            <svg class="extract" viewBox="0 0 58 27" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M1 23Q24 6 55 7M47 1L56 7L47 15" stroke="currentColor" stroke-width="1.4"/>
            </svg>
            <span class="detail">
              <i>1 节 AA 电池</i>
              <span class="crop"><img :src="project.example.image" alt="从手册安装图中放大的鼠标电池仓"/></span>
            </span>
          </button>
        </div>

        <!-- 手册是第二层弹窗，方向键只在这一层处理，避免翻到下一个项目。 -->
        <dialog ref="page" class="guide-view" aria-label="华为 MateBook B3-420 用户指南，第 11 页"
                @click.self="page?.close()" @keydown.left.stop @keydown.right.stop>
          <div class="paper-holder">
            <div class="guide-head">
              <b>华为 MateBook B3-420 用户指南</b>
              <button @click="page?.close()" type="button" aria-label="关闭手册">×</button>
            </div>
            <div ref="paperScroll" class="paper-scroll">
              <button type="button" class="manual-sheet" :class="{ zoom }" :aria-label="zoom ? '还原手册' : '放大手册'" @click="toggleZoom">
                <img :src="project.example.guide" width="1161" height="1642" alt="蓝牙鼠标为可选配件，需安装一节 AA 电池。按图示从鼠标尾部打开上盖，按正负极标志装入电池后合上上盖。">
              </button>
            </div>
            <div class="guide-foot">第 11 页　·　点击页面{{ zoom ? '还原' : '放大' }}</div>
          </div>
        </dialog>
      </section>
    </section>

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
  </div>
</template>

<style scoped>
.shop-solution {
  padding-top: 8px;
}
.shop-case > h4, .shop-solution > h4 { font-size: 1.34em; line-height: 1.55; margin: 0 }
.shop-case > h4::before, .shop-solution > h4::before { content: '✦'; color: var(--gold); margin-right: .52em }
.shop-solution > p { line-height: 1.75; text-wrap: pretty }

/* 信件翻到第二屏时，卡片用剩余高度分配三段图文的间距，字号保持不变。 */
/* 上述旧版分配方式会拉大高屏留白。现在由内容决定高度，行高和插画白边也计入视觉间距。 */
.plan-panel {
  --rust: #965916;
  --sketch: 'KaiTi', 'STKaiti', var(--serif);
  font-size: clamp(14px, .94em, 15px);
  letter-spacing: .028em;
  margin-top: 24px;
  padding: 28px 6.4%;
  box-shadow: 0 2px 7px #6d4c2009, inset 0 0 0 1px #ffffffe8;
  border: 1px solid #d4ac694f;
  border-radius: 12px;
  background: rgba(255, 254, 251, .86);
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.plan-panel h4 {
  line-height: 1.5;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.05em;
  font-size: 1.51em;
  letter-spacing: .075em;
  margin: 0;
}
.plan-panel h4::before, .plan-panel h4::after {
  content: '';
  height: 1px;
  width: 2.5em;
  background: linear-gradient(to right,transparent,#c69854);
}
.plan-panel h4::after { transform: rotate(180deg) }
.topic {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 24px;
  min-width: 0;
}
.topic + .topic { margin-top: 4px }
.retrieve .copy { grid-area: 1 / 2 }
.retrieve strong { color: var(--ink); font-weight: 700; white-space: nowrap }
.plan-panel h5 { font-size: 1.245em; color: #142a59; margin: 0; line-height: 1.5; letter-spacing: .05em }
.topic .copy p {
  color: #2b3a58;
  -webkit-text-stroke: 0;
  line-height: 1.75;
  letter-spacing: .025em;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.sample-panel { width: min(100%, 300px); text-align: center }
.sample-answer { display: flex; flex-direction: column; align-items: center; gap: 1em; padding-top: .7em }
.pair { display: flex; align-items: center; width: 100%; justify-content: center; gap: .68em; font-size: 1.32em; line-height: 1.5 }
.pair i { font-family: Georgia, var(--sketch); font-style: italic; font-weight: 400; white-space: nowrap }
.pair > svg { width: 1.94em; color: #9d681e }
.normalized { position: relative; margin-left: .32em }
.normalized svg { position: absolute; inset: -.3em -19%; width: 138%; height: 148%; color: #da9a34; transform: rotate(-3deg) }
.guide-name { color: #4a5b78; font-size: .94em; letter-spacing: .025em; line-height: 1.6 }
.plan-panel .inline-action {
  display: inline-flex;
  align-items: center;
  gap: .42em;
  color: var(--rust);
  font-size: .925em;
  line-height: 1.45;
  min-height: 32px;
  margin-top: .28em;
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-color: #bd893f82;
  letter-spacing: .04em;
}
.inline-action svg { width: 1.04em; height: 1.04em; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round }
.plan-panel .inline-action:hover { color: #613000; text-decoration-color: currentColor }
.retrieval-art { display: block; width: min(100%, 246px); height: auto; justify-self: end }
.plan-panel .figure-link {
  display: flex;
  gap: 3%;
  align-items: center;
  justify-content: center;
  cursor: zoom-in;
  width: min(100%, 300px);
  position: relative;
}
.mini-page {
  position: relative;
  display: block;
  width: 32%;
  background: white;
  padding: 2px;
  border: 1px solid #decdb7;
  box-shadow: 1px 3px 5px #6d482529, 3px 2px #fff,4px 3px 1px #cfac7a69;
  transform: rotate(-5deg);
}
.mini-page img { display: block; width: 100%; height: auto }
.mini-page span {
  position: absolute;
  left: 22%; right: 21%; top: 61.5%; height: 10%;
  border: 1.2px solid #d18b23;
  border-radius: 2px; background: #fbd8844a
}
.extract { width: 18%; margin-left: -6%; transform: translateY(54%); color: #be862c }
.detail { width: 44%; position: relative; margin-top: 1em }
.detail i {
  display: block;
  margin: 0 auto .65em;
  color: #344571;
  font: normal 1.1em var(--sketch);
  transform: rotate(-4deg);
  width: max-content;
  letter-spacing: .045em
}
/* 放大手册中间一幅图，以免三幅缩到一起看不清电池仓。完整图保留在问答与原页里。 */
.crop { display: block; overflow: hidden; width: 100%; aspect-ratio: 1.51; mix-blend-mode: multiply }
.crop img { display: block; width: 358.7%; max-width: none; transform: translateX(-35.45%) }
.guide-view {
  position: fixed; inset: 0; margin: auto; padding: 0; border: 0; color: var(--ink); border-radius: 8px;
  background: #fffcf7; box-shadow: 0 15px 60px #07173e40; font-size: 14px;
}
.guide-view::backdrop { background: #0c173c9c; backdrop-filter: blur(2px) }
.paper-holder { width: min(740px, 91vw) }
.guide-head { display: flex; align-items: center; justify-content: space-between; padding: 0 .8em 0 1.5em; border-bottom: 1px solid #dfd6c2 }
.guide-view .guide-head button { width: 44px; font-size: 24px }
.paper-scroll { height: min(78vh, 950px); overflow: auto; overscroll-behavior: contain; background: #f2eee8 }
.guide-view .manual-sheet { cursor: zoom-in; display: block; height: 100%; margin: auto; width: fit-content }
.manual-sheet img { display: block; height: 100%; width: auto }
.guide-view .manual-sheet.zoom { cursor: zoom-out; height: auto; width: 100% }
.manual-sheet.zoom img { width: 100%; height: auto }
.guide-foot { padding: .68em; text-align: center; color: #715834; font-size: 13px }
@media (prefers-reduced-motion: no-preference) {
  .pair { animation: show-pair .24s ease-out }
  .mini-page { transition: transform .25s }
  .figure-link:hover .mini-page { transform: rotate(-1deg) translateY(-2px) }
  @keyframes show-pair { from { transform: translateY(3px); opacity: .28 } }
}
.shop-case > h4 { margin-top: 40px }
.project-results { display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; margin: 8px 0 }
.project-results div + div { border-left: 1px solid #d4a36099 }
.project-results strong { display: block; font-size: 1.5em; line-height: 1.25; font-variant-numeric: tabular-nums lining-nums }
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
.project-results span { display: block; line-height: 1.25; font-size: .95em }
.shop-case .review-note { line-height: 1.6; font-size: .86em; text-align: center; color: #725333 }
/* 较矮的桌面屏先收紧段落间距，保留原字号和按钮点击范围。 */
@container (min-width: 615px) and (height < 705px) {
  .plan-panel { padding-block: 24px; margin-top: 20px }
  .shop-case > h4 { margin-top: 32px }
}
@media (max-width: 740px) {
  .shop-solution > h4, .shop-case > h4 { font-size: 1.16em }
  .project-results { grid-template-columns: 1fr; gap: .28em }
  .project-results div { display: flex; flex-direction: row-reverse; align-items: baseline; justify-content: space-between }
  .project-results div + div { border: none }
  .project-results strong { font-size: 1.12em }
}
@container (width < 615px) {
  .plan-panel { gap: 2.5em; padding: 2em 6% }
  .plan-panel h4 { font-size: 1.2em; white-space: nowrap }
  .topic { grid-template-columns: 1fr; gap: 1.2em }
  .topic + .topic { margin-top: 0 }
  .sample-panel, .retrieval-art { justify-self: center }
  .retrieve .copy { grid-area: auto }
  .plan-panel .figure-link { max-width: 240px; margin: auto }
  .paper-holder { width: 88vw }
  .manual-sheet img { max-width: 100%; object-fit: contain }
  .guide-view .manual-sheet { max-width: 100% }
}
</style>
