<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { resumeProjects as projects } from '../data/resumeProjects'
import ProjectSteps from './ProjectSteps.vue'
import ShopkeeperConversation from './ShopkeeperConversation.vue'
import ShopkeeperCase from './ShopkeeperCase.vue'
import WenshuConversation from './WenshuConversation.vue'
import WenshuCase from './WenshuCase.vue'

const dialog = ref<HTMLDialogElement>()
const sheet = ref<HTMLElement>()
const reader = ref<HTMLElement>()
// 仅在打开信件后挂载内容，重读时重置问答、型号示例和动效。
const opened = ref(false)
const index = ref(0)
const project = computed(() => projects[index.value])
const hasScene = computed(() => 'stepDetails' in project.value)
const following = computed(() => projects[(index.value + 1) % projects.length])
let opener: HTMLButtonElement
let closing = false

const readingAction = ref<'next' | 'start' | null>(null)
let readerResize: ResizeObserver

function updateReadingHint() {
  const el = reader.value!
  const end = el.scrollHeight - el.clientHeight
  if (!hasScene.value || end <= 1) readingAction.value = null
  else readingAction.value = end - el.scrollTop <= 1 ? 'start' : 'next'
}

function scrollLetter() {
  const el = reader.value!
  // 对话和流程完整露出时，直接将下一段对齐纸面，避免留下半截流程图。
  const cover = el.querySelector('.scene-cover')
  const startsOnCover = el.scrollTop === 0 && cover && cover.clientHeight <= el.clientHeight
  // 保留一小段已读内容，避免换屏时把正好落在纸边的一行字漏掉。
  const next = startsOnCover ? cover.clientHeight : el.scrollTop + el.clientHeight * .9
  el.scrollTo({
    top: readingAction.value === 'start' ? 0 : next,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}

onMounted(() => {
  readerResize = new ResizeObserver(updateReadingHint)
  readerResize.observe(reader.value!)
})
onUnmounted(() => readerResize.disconnect())

// 信件在原生模态层中独立排版。按两个元素在视口中的实际位置展开，换信后仍收回最初的邮票。
function unfold(opening: boolean) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const paper = sheet.value!
  // 连续点开、退出时先结束展开，避免用动画中间尺寸反算缩放比例。
  paper.getAnimations().forEach(animation => animation.finish())
  const card = opener.getBoundingClientRect()
  const rect = paper.getBoundingClientRect()
  const dx = card.left + card.width / 2 - rect.left - rect.width / 2
  const dy = card.top + card.height / 2 - rect.top - rect.height / 2
  const transform = `translate(${dx}px, ${dy}px) scale(${card.width / rect.width}, ${card.height / rect.height})`
  const motion = paper.animate([
    { transform, opacity: .22 },
    { transform: 'none', opacity: 1 },
  ], {
    duration: opening ? 420 : 230,
    direction: opening ? 'normal' : 'reverse',
    easing: opening ? 'cubic-bezier(.2,.77,.2,1)' : 'ease-out',
  })
  return motion.finished
}

async function openLetter(event: MouseEvent, selected: number) {
  opener = event.currentTarget as HTMLButtonElement
  index.value = selected
  opened.value = true
  await nextTick()
  dialog.value!.showModal()
  reader.value!.scrollTop = 0
  updateReadingHint()
  if (hasScene.value) reader.value!.focus({ preventScroll: true })
  await unfold(true)
}

async function closeLetter() {
  if (closing) return
  closing = true
  await unfold(false)
  dialog.value!.close()
  opened.value = false
  // 触屏点击以及 Safari 鼠标点击未必会聚焦按钮，显式还原焦点并保持页面滚动位置。
  opener.focus({ preventScroll: true })
  closing = false
}

async function turnPage(delta: number) {
  if (closing) return
  index.value = (index.value + delta + projects.length) % projects.length
  await nextTick()
  reader.value!.scrollTop = 0
  updateReadingHint()
  reader.value!.focus({ preventScroll: true })
}
</script>

<template>
  <div class="project-stamps">
    <button v-for="(item, i) in projects" :key="item.id" type="button"
            :class="['project-card', item.id]" aria-haspopup="dialog"
            :aria-label="item.name + '，查看详情'" @click="openLetter($event, i)">
      <span class="stamp-art" aria-hidden="true"></span>
      <span class="stamp-heading">
        <strong class="stamp-name">{{ item.name }}</strong><em v-if="item.id === 'shop'">{{ item.subtitle }}</em>
      </span>
      <span class="stamp-sub">{{ item.id === 'shop' ? item.description : item.subtitle }}</span>
      <span class="stamp-question">{{ item.question[0] }}<br>{{ item.question[1] }}</span>
      <span class="stamp-rule" aria-hidden="true">✦</span>
      <span class="stamp-label">{{ item.highlight[0] }}</span>
      <strong class="stamp-result">{{ item.highlight[1] }}</strong>
      <span class="read-link">查看详情 <span aria-hidden="true">⟶</span></span>
    </button>
  </div>

  <dialog ref="dialog" class="project-view" aria-labelledby="project-name"
          @click.self="closeLetter" @cancel.prevent="closeLetter"
          @keydown.left.prevent="turnPage(-1)" @keydown.right.prevent="turnPage(1)">
    <article ref="sheet" class="project-paper" :class="{ 'scene-letter': hasScene }">
      <button type="button" class="letter-close" aria-label="关闭项目信件" autofocus @click="closeLetter">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3L17 17M3 17L17 3"/></svg>
      </button>
      <div ref="reader" class="letter-reader" tabindex="0" aria-labelledby="project-name" role="region"
           @scroll="updateReadingHint">
        <div v-if="opened" :key="project.id" :class="['letter-content', project.id]">
          <div :class="{ 'scene-cover': hasScene }">
            <header>
              <span class="context">{{ project.context }}</span>
              <h3 id="project-name" aria-live="polite">{{ project.name }} <em>{{ 'detailSubtitle' in project ? project.detailSubtitle : project.subtitle }}</em></h3>
              <p>{{ project.description }}</p>
              <div class="seal" aria-hidden="true">
                <div class="mini-stamp"><div class="stamp-art"></div></div>
                <svg viewBox="0 0 164 94" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round">
                  <circle cx="45" cy="45" r="41" stroke-dasharray="20 2 15 1 4 2 9 1"/>
                  <circle cx="45" cy="45" r="33" stroke-dasharray="8 2 14 1 5 1" stroke-width="1.25"/>
                  <circle cx="45" cy="45" r="12"/>
                  <path d="M56 37C81 29 61 44 45 50S10 58 33 44"/>
                  <path v-for="n in 3" :key="n" :transform="`translate(0 ${n * 13})`" d="M71 29C100 11 123 55 161 30"/>
                </svg>
              </div>
            </header>
            <svg class="star-rule" viewBox="0 0 1000 34" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 18C120 -5 343 44 483 16C350 39 123 -8 0 18M1000 18C880 -5 657 44 517 16C650 39 877 -8 1000 18M500 0Q501 15 516 17Q502 18 500 34Q498 18 484 17Q498 15 500 0"/>
            </svg>
            <ShopkeeperConversation v-if="project.id === 'shop'" :example="project.example" />
            <WenshuConversation v-else-if="project.id === 'chart'" :example="project.example" />
            <template v-else>
              <h4 class="letter-question">{{ project.question.join('') }}</h4>
              <p>{{ project.problem }}</p>
              <p>{{ project.solution }}</p>
            </template>
            <ProjectSteps :steps="project.steps" :details="'stepDetails' in project ? project.stepDetails : undefined" />
          </div>
          <ShopkeeperCase v-if="project.id === 'shop'" :project="project" />
          <div v-else-if="project.id === 'chart'" class="wenshu-details">
            <WenshuCase :project="project" />
          </div>
          <template v-else>
            <h4 class="review-title">{{ project.reviewTitle }}</h4>
            <p><strong>{{ project.evidence }}</strong>{{ project.review }}</p>
            <div class="project-results">
              <div v-for="result in project.results" :key="result.label">
                <strong>
                  <template v-if="'before' in result">{{ result.before }} <i>→</i> </template>{{ result.value }}
                </strong>
                <span>{{ result.label }}</span>
              </div>
            </div>
            <p class="review-note">{{ project.note }}</p>
          </template>
        </div>
      </div>
      <footer class="letter-actions">
        <button type="button" @click="closeLetter">←　返回项目作品</button>
        <span>
          {{ String(index + 1).padStart(2, '0') }}　/　{{ String(projects.length).padStart(2, '0') }}
          <button v-if="readingAction" type="button" class="read-more" @click="scrollLetter">
            {{ readingAction === 'start' ? '回到开头 ↑' : '继续阅读 ↓' }}
          </button>
        </span>
        <button type="button" @click="turnPage(1)">下一项 <b>{{ following.name }}</b> →</button>
      </footer>
    </article>
  </dialog>
</template>

<style scoped>
.project-stamps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2.7%;
  margin: 2.8em -2.4% 4em;
}
.shop { --accent: #aa5519; --tint: #fff0d9; --left-edge: 25.112% }
.chart { --accent: #385ca6; --tint: #ebf0ff; --left-edge: 47.683% }
.love { --accent: #b34860; --tint: #ffeae7; --left-edge: 70.179% }
.project-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: none;
  padding: 5.2% 5.2% 6.8%;
  color: var(--ink);
  background: transparent;
  filter: drop-shadow(2px 4px 5px #84461230);
  font-size: clamp(12px, .96vw, 16px);
  line-height: 1.5;
  transition: transform .3s ease, filter .3s ease;
  scroll-margin-block: calc(var(--bar) + 12px) 70px;
  /* 触屏的整块系统高亮会在信件弹出后停留一瞬，改用邮票阴影反馈点按。 */
  -webkit-tap-highlight-color: transparent;
}
.project-card:active { filter: drop-shadow(1px 2px 2px #74401955) }
/* 镂空只作用于纸面，四边独立取整，避免响应式宽度把齿孔切成半个。 */
.project-card::before, .mini-stamp::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(var(--tint), #fff9f0 60%, #fff5e6);
  --pitch: 13.3px;
  --edge: transparent 18%, #000 23%;
  mask:
    radial-gradient(circle at top, var(--edge)) top / var(--pitch) var(--pitch) round no-repeat,
    radial-gradient(circle at bottom, var(--edge)) bottom / var(--pitch) var(--pitch) round no-repeat,
    radial-gradient(circle at left, var(--edge)) left / var(--pitch) var(--pitch) no-repeat round,
    radial-gradient(circle at right, var(--edge)) right / var(--pitch) var(--pitch) no-repeat round,
    linear-gradient(black 0 0) center / calc(100% - 10px) calc(100% - 10px) no-repeat;
}
.stamp-art {
  display: block;
  width: 100%;
  aspect-ratio: 248 / 179;
  /* 定稿原图 1586 × 992。只显示三张插画的画幅，文字和数值都由页面渲染。 */
  background: url('/textures/resume/project-postage-cards.png') var(--left-edge) 26.2% / 639.516% auto no-repeat;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 24%, transparent);
}
.stamp-heading { margin-top: .87em; font-size: 1.68em; letter-spacing: .03em }
.stamp-sub { margin-top: .24em; color: var(--accent); font-size: .91em; letter-spacing: .05em }
.stamp-heading em { margin-left: .45em; font-size: .55em; letter-spacing: 0; color: var(--accent) }
.project-card.shop { container-type: inline-size }
.shop .stamp-sub { letter-spacing: 0 }
/* 信纸在不同断点的宽度不连续，按邮票内宽收紧长副标题，让三张卡的问句保持对齐。 */
@container (max-width: 175px) {
  .stamp-heading em { font-size: .5em; margin-left: .32em }
  .shop .stamp-sub { letter-spacing: -.075em; white-space: nowrap }
}
.stamp-question {
  position: relative;
  margin-top: 1.65em;
  width: 92%;
  color: #29385b;
  line-height: 1.8;
  letter-spacing: .025em;
}
.stamp-question::before, .stamp-question::after, .letter-question::before, .letter-question::after {
  font: bold 2.1em/.8 Georgia, serif;
  color: var(--accent);
  opacity: .58;
  position: absolute;
}
.stamp-question::before { content: '“'; left: 0; top: -.1em }
.stamp-question::after { content: '”'; right: 0; bottom: -.49em }
.stamp-rule { display: flex; width: 89%; align-items: center; gap: .5em; color: var(--accent); margin: 1.14em 0 .76em; font-size: .94em }
.stamp-rule::before, .stamp-rule::after { content: ''; flex: 1; border-top: 1px dashed; opacity: .45 }
.stamp-label { font-size: .92em }
.stamp-result { font-size: 1.36em; margin: .24em 0 2.1rem; color: var(--accent) }
.chart .stamp-result { font-size: 1.11em; line-height: 1.84 }
.read-link { font-size: 1em; margin-top: auto; letter-spacing: .07em; position: relative }
.read-link span { margin-left: .25em }
.read-link::after, .letter-content em::after {
  content: '';
  position: absolute;
  inset: 96% -4% auto;
  height: .18em;
  background: var(--accent);
  opacity: .65;
  clip-path: polygon(0 42%, 34% 15%, 47% 2%, 93% 44%, 100% 68%, 50% 62%, 1% 100%);
}
.project-card:focus-visible { outline: 2px dashed var(--ink); outline-offset: 4px }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .project-card:hover {
    transform: translateY(-7px) rotate(-1.3deg);
    filter: drop-shadow(3px 10px 8px #73370842);
  }
  .project-card.chart:hover { transform: translateY(-7px) rotate(1.3deg) }
}
@media (max-width: 620px) {
  .project-stamps { grid-template-columns: minmax(0, 306px); justify-content: center; gap: 26px; margin-top: 2em }
  .project-card { font-size: clamp(14px, 4vw, 16px) }
}
@media (prefers-reduced-motion: reduce) {
  .project-card { transition: none }
}

:global(html:has(.project-view[open])) { overflow: hidden }
.project-view {
  inset: 0;
  width: 100%;
  height: 100%;
  max-height: none;
  max-width: none;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: clamp(14px, min(1.1vw, 1.61vh), 17px);
  overflow: hidden;
}
.project-view[open] { display: grid; place-items: center }
.project-view::backdrop { background: #03133bc2; backdrop-filter: blur(1.8px) }
.project-paper {
  width: min(60em, 94%);
  display: flex;
  flex-direction: column;
  max-height: 94dvh;
  position: relative;
  isolation: isolate;
  padding-block: 2.75em 1.55em;
  filter: drop-shadow(0 1em 1.3em #040b2870);
}
.project-paper::before, .project-paper::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  border-image: url('/textures/resume/paper.webp') 84 0 fill stretch;
  border-style: solid;
  border-width: 3em 0;
  border-color: transparent;
  filter: brightness(1.035);
}
.project-paper::before {
  transform: translate(-.48em, .28em) rotate(-1.6deg);
  filter: brightness(.91) sepia(.09);
}
.letter-reader {
  margin-inline: 3%;
  padding: .4em 6% .25em;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #bc873f85 transparent;
}
/* 信内交互由多个子组件渲染，共用无底色的按钮样式，具体颜色和间距由各组件决定。 */
.project-view :deep(:where(button)) {
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  min-height: 44px;
  -webkit-tap-highlight-color: transparent;
}
.project-view :deep(button:active) { opacity: .65 }
.project-view :deep(button:focus-visible) { outline: 1px dashed #aa701a; outline-offset: 2px }
.letter-reader:focus-visible { outline: none; box-shadow: inset 2px 0 #c9903b }
.project-view .letter-close {
  position: absolute;
  z-index: 1;
  right: 4.8%;
  top: 1.55em;
  width: 44px;
  display: grid;
  place-items: center;
  border-radius: 50%;
}
.letter-close svg { width: 34px; height: 34px; padding: 7px; stroke: currentColor; stroke-width: 1.4; border-radius: 50%; border: 1px solid #21386d6b }
.letter-close:hover svg { background-color: #f4dec4 }
.letter-content header { position: relative; padding-right: 34%; min-height: 7em }
.context { color: #935319; font-style: italic; letter-spacing: .07em; font-size: .88em }
.letter-content h3 {
  margin: .25em 0 .12em;
  font-size: 2.58em;
  line-height: 1.28;
  letter-spacing: .045em;
}
.letter-content em {
  font-size: .55em;
  font-weight: 400;
  font-style: normal;
  white-space: nowrap;
  position: relative;
  letter-spacing: .025em;
}
.letter-content.shop em { font-size: .72em; font-style: italic }
.letter-content em::after { background: #f2b051 }
.letter-content header p { font-size: 1.1em; color: var(--ink); letter-spacing: .03em }
.seal { position: absolute; right: 3.6%; width: 21.5%; top: -.16em }
.mini-stamp {
  position: relative;
  padding: 6%;
  transform: rotate(8deg);
  filter: drop-shadow(2px 4px 3px #693c2538);
}
.mini-stamp::before { --pitch: 9px; background: #fffbf2 }
.seal svg { position: absolute; left: -47%; bottom: 0; width: 76%; color: #323e84ab }
.letter-content .star-rule { margin: 1.28em -2% .85em }
.letter-content h4 { font-size: 1.34em; line-height: 1.65; margin-bottom: .3em }
.letter-question::before, .letter-question::after {
  position: static;
  font-size: 1.85em;
  vertical-align: -.2em;
  color: var(--gold);
  opacity: 1;
}
.letter-question::before { content: '“'; margin-right: .25em }
.letter-question::after { content: '”'; margin-left: .3em }
.letter-content p { line-height: 1.85; text-wrap: pretty }
.review-title::before { content: '✦'; margin-right: .52em; color: var(--gold) }
.letter-content p strong { margin-right: .18em }
.project-results { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); text-align: center; margin: 1.55em 0 1em }
.project-results div + div { border-left: 1px solid #d4a36099 }
.project-results strong { display: block; font-size: 1.28em; line-height: 1.5; margin-bottom: .27em; color: #102d71 }
.project-results i { margin-right: .25em; color: #b66918; font-style: normal }
.project-results span { font-size: .93em }
.letter-content .review-note { font-size: .82em; text-align: center; color: #725333; text-wrap: balance }
/* 首屏以信内可读区域为准，给信头和固定的翻页按钮留出实际高度。 */
.scene-letter { height: 94dvh }
.scene-letter .letter-reader { flex: 1; container-type: size }
.scene-letter .letter-actions { flex: none }
.scene-cover { display: flex; flex-direction: column; min-height: 100cqh; padding-bottom: 1.05em }
.scene-cover header, .scene-cover .star-rule { flex: none }
.letter-content .scene-cover .star-rule { margin-bottom: .35em }
/* 双图比单张手册图更高，短屏先收紧信头和流程周围的留白，保持坐标轴清晰。 */
@container (height < 47.8em) and (width > 565px) {
  .chart .scene-cover { padding-bottom: .45em }
  .chart .scene-cover header { font-size: .9em }
  .chart .seal { width: 19% }
  .chart .scene-cover .star-rule { margin-block: .58em .2em }
  .chart .scene-cover .project-steps { margin-block: 1em .1em }
}
@container (height < 43.5em) and (width > 565px) {
  .chart .scene-cover { font-size: .92em }
}
.wenshu-details {
  /* 卡片短于阅读区时居中，避免滚到底还露出上方流程的半行文字。 */
  display: grid;
  align-content: center;
  min-height: 100cqh;
}
.letter-actions {
  margin: 1.1em 9% 0;
  border-top: 1px dashed #c382338f;
  padding-top: .55em;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  font-size: .92em;
}
.letter-actions span { font-style: italic; color: #935319 }
.letter-actions .read-more { margin-left: 1.3em; font-style: normal }
.letter-actions > button:first-child { justify-self: start }
.letter-actions > button:last-child { justify-self: end; color: #935319 }
.letter-actions b { margin-inline: .5em }
.letter-actions button:hover { text-decoration: underline; text-underline-offset: .35em }
@media (prefers-reduced-motion: no-preference) {
  .letter-content { animation: turn .3s ease-out }
  .project-view[open]::backdrop { animation: darken .26s ease-out }
  @keyframes turn { from { opacity: .25; transform: translateY(6px) } }
  @keyframes darken { from { background: transparent; backdrop-filter: blur(0) } }
}
@media (max-height: 800px) {
  .project-paper { padding-block: 2.05em 1.15em }
  .letter-content .star-rule { margin-block: .85em .55em }
  .letter-actions { margin-top: .8em; padding-top: .24em }
}
@media (max-width: 780px) {
  .project-paper { width: 97% }
  .letter-reader { padding-inline: 4% }
  .letter-actions { margin-inline: 7% }
  .project-view .letter-close { right: 3.25%; top: .8em }
  .letter-content h3 { font-size: 2.15em }
  .letter-content header { min-height: 0 }
  .seal { right: 7%; top: .8em }
  .letter-content .review-note { font-size: .91em }
}
@media (max-width: 580px) {
  .project-paper { padding-block: 3.7em 1.9em }
  /* 竖屏长信的背页旋转后会越过弹层边界，只减小背页倾角，保留正文宽度。 */
  .project-paper::before { transform: rotate(-.5deg) }
  .letter-content header { padding-right: 0 }
  .letter-content h3 { font-size: clamp(20px, 6.5vw, 30px); margin: .42em 0 .65em }
  .letter-content em { display: block; width: fit-content; margin-top: .3em; font-size: .72em }
  .letter-content header p { font-size: 1.05em; line-height: 1.65 }
  .seal { top: 1.2em; right: 3%; width: min(27%, 104px) }
  .letter-content .star-rule { margin-block: .6em; height: 1em }
  .letter-content h4 { font-size: 1.16em; text-wrap: balance; margin-bottom: .18em }
  .letter-content p { line-height: 1.7 }
  .letter-question::before, .letter-question::after { font-size: 1.42em; margin: 0 }
  .project-results { grid-template-columns: 1fr; gap: .28em; padding-inline: .4em; margin-block: .9em .6em }
  .project-results div { display: flex; flex-direction: row-reverse; align-items: baseline; justify-content: space-between }
  .project-results div + div { border: none }
  .project-results strong { font-size: 1.12em; margin: 0 }
  .letter-content .review-note { text-align: left }
  .letter-actions { grid-template-columns: auto 1fr; font-size: .95em; padding-top: .6em; margin-top: .6em }
  .letter-actions span { grid-row: 1; grid-column: span 2; text-align: center }
  .letter-actions b { margin-inline: .15em; white-space: nowrap }
}
@media (max-height: 480px) {
  .project-paper { padding-block: 1.7em 1.2em }
  .letter-actions { padding-top: 0; margin-top: .2em }
}
</style>
