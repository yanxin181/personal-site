<script setup lang="ts">
import { ref } from 'vue'
import type { resumeProjects } from '../data/resumeProjects'

type Shopkeeper = Extract<typeof resumeProjects[number], { id: 'shop' }>
defineProps<{ example: Shopkeeper['example'] }>()

const before = ref(false)
</script>

<template>
  <section class="scene-preview" aria-label="蓝牙鼠标咨询示例">
    <div class="illustration" aria-hidden="true">
      <img src="/textures/resume/shopkeeper-helper.png" alt="" width="1205" height="1305">
      <!-- 按插画原始坐标绘制瞳孔和星光，共用同一画幅以免缩放后偏离眼睛和手指。 -->
      <svg v-if="!before" viewBox="0 0 1205 1305" fill="none">
        <g class="blink" fill="#402b32">
          <path d="M511 345 Q527 288 570 332 Q554 390 511 345 M611 324 Q625 272 671 316 Q650 368 611 324"/>
          <circle cx="551" cy="329" r="8" fill="ivory"/>
          <circle cx="652" cy="311" r="8" fill="ivory"/>
        </g>
        <g class="spark">
          <path fill="#fffad0" d="M1002 376 Q1008 440 1066 452 Q1007 460 1002 527 Q993 461 932 452 Q994 443 1002 376"/>
          <path d="M1066 398l29-26m-7 65 39-4m-65 68 31 20" stroke="#ffc045" stroke-width="9" stroke-linecap="round"/>
        </g>
      </svg>
    </div>

    <div class="dialogue">
      <div class="ask-bubble">
        <svg class="callout" width="17" height="25" viewBox="0 0 17 25" fill="none" aria-hidden="true">
          <path d="M-1 1 H2 Q5 11 16 15 Q10 21 1 23 H-1" fill="#e0e6f7"/>
          <path d="M2 1 Q5 11 16 15 Q10 21 2 23" stroke="#9eaace" stroke-linejoin="round"/>
        </svg>
        <div class="product-name">
          <svg viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">
            <rect x="4" y="2" width="16" height="12" rx="1.5"/>
            <path d="M4 14l-3 3q0 1 2 1h18q2 0 2-1l-3-3M10 16h4"/>
          </svg>
          {{ example.product }}
        </div>
        <p>{{ example.question }}</p>
      </div>
      <div class="guide-bubble" :class="{ previous: before }" aria-live="polite" aria-atomic="true">
        <svg class="callout" width="21" height="29" viewBox="0 0 21 29" fill="none" aria-hidden="true">
          <path d="M20.5 1 Q17 10 1 12 Q9 21 20.5 27 L22 27 L22 1" fill="#fffdf6"/>
          <path d="M19 1 Q16 10 1 12 Q9 22 19 27" stroke="#d4aa69" stroke-linejoin="round"/>
        </svg>
        <div class="reply" :aria-hidden="before">
          <p>蓝牙鼠标是<mark>{{ example.accessory }}</mark>，是否赠送要看店铺活动。<br>这款鼠标用 <mark>{{ example.battery }}</mark>。</p>
          <figure class="diagram">
            <img :src="example.image" width="843" height="154" alt="华为 MateBook B3-420 用户指南中的蓝牙鼠标电池安装示意图">
            <figcaption><span v-for="caption in example.captions" :key="caption">{{ caption }}</span></figcaption>
          </figure>
        </div>
        <div class="reply" :aria-hidden="!before">
          <p>{{ example.before }}</p>
          <ul>
            <li v-for="choice in example.choices" :key="choice">{{ choice }}</li>
          </ul>
        </div>
      </div>
      <button type="button" class="compare-control" @click="before = !before">
        <svg viewBox="0 0 22 22" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 4v5h5M3.4 9A8 8 0 1 1 4 15"/><path d="M11 6.5V11l3 1.5"/>
        </svg>
        {{ before ? '回到优化后的回答' : '看看优化前的回答' }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.scene-preview {
  flex: 1;
  display: grid;
  grid-template-columns: 39% 60%;
  gap: 1%;
  align-items: center;
  position: relative;
  margin: .65em 0 1em;
}
.illustration { position: relative; height: 100%; pointer-events: none }
.illustration img, .illustration svg {
  width: 120%;
  height: 100%;
  position: absolute;
  left: -14%;
  top: -.16em;
  object-fit: contain;
}
.illustration svg { overflow: visible }
.dialogue { display: flex; flex-direction: column; align-items: start; gap: 1.3em; position: relative }
.dialogue p { line-height: 1.7; letter-spacing: .012em; -webkit-text-stroke: .017em; color: #172854 }
.callout { position: absolute; pointer-events: none }
.ask-bubble {
  position: relative;
  align-self: end;
  margin-right: 3%;
  font-size: 1.055em;
  padding: .82em 1.15em .8em;
  border-radius: 1.4em;
  background: #e0e6f7;
  border: 1px solid #9eaace;
  box-shadow: 1px 2px .1em #6b5f9212;
}
.ask-bubble .callout { right: -15.5px; top: 46% }
.product-name {
  display: flex;
  align-items: center;
  gap: .55em;
  font-size: .84em;
  color: #475d8a;
  line-height: 1.42;
  margin-bottom: .3em;
}
.product-name svg { width: 1.2em; height: 1.1em }
.guide-bubble {
  position: relative;
  display: grid;
  width: 94%;
  font-size: 1.075em;
  padding: 1.05em 1.2em 1.15em;
  background: #fffdf6;
  border: 1px solid #d4aa69;
  box-shadow: .16em .24em .6em #a8611614;
  border-radius: 1.3em;
}
.guide-bubble .callout { top: 1.15em; left: -19.5px; background: linear-gradient(to right,transparent 84%,#fffdf6 84%) center / 100% 87% no-repeat }
/* 两版共享同一格，切换时保留较高回答的高度，避免鼠标下的对比入口跳动。 */
.reply { grid-area: 1 / 1; align-self: center; min-width: 0 }
.reply[aria-hidden=true] { visibility: hidden }
.reply mark { color: inherit; font-weight: bold; background: linear-gradient(transparent 63%,#fae3a7 63% 92%,transparent 92%) }
.reply ul { margin-top: .7em; line-height: 2; color: #485778 }
.reply li::before { content: '·'; color: #a36829; padding-right: .65em }
.diagram { background: white; padding: 1.1em .88em .67em; margin: .74em 0 0; border: 1px solid #ebdece; border-radius: .55em }
.diagram img { width: 100%; height: auto; display: block }
.diagram figcaption { display: grid; grid-template-columns: repeat(3,1fr); color: #665243; font-size: .82em; line-height: 1.7; margin: .4em -.62em 0; text-align: center }
.dialogue .compare-control {
  display: flex;
  align-items: center;
  gap: .4em;
  color: #8c511a;
  font-size: .94em;
  line-height: 1.4;
  align-self: flex-end;
  margin: calc(.35em - 22px) 7% calc(.7em - 22px) 0;
  text-decoration: underline;
  text-decoration-color: #bf8047a1;
  text-underline-offset: .34em;
}
.compare-control svg { width: 1.2em; height: 1.2em }
.dialogue .compare-control:hover { color: #66360e; text-decoration-color: currentColor }
.blink, .spark { opacity: 0 }
@media (prefers-reduced-motion: no-preference) {
  .blink { transform-origin: 590px 323px; animation: blink .47s .32s ease both }
  .spark { transform-origin: 1002px 452px; animation: light .68s .68s ease-out both }
  .guide-bubble:not(.previous) { transform-origin: 0 20%; animation: answer .46s .91s cubic-bezier(.2,.78,.27,1.16) both }
  .previous .reply[aria-hidden=false] { animation: answer .23s ease-out }
  @keyframes blink {
    0%, 100% { opacity: 0; transform: scaleY(.1) }
    32%, 74% { opacity: 1; transform: scaleY(1) }
  }
  @keyframes light {
    0% { opacity: 0; transform: scale(.35) }
    40% { opacity: 1; transform: scale(1.25); filter: drop-shadow(0 0 20px #ffbd17) }
    100% { opacity: 0; transform: scale(1) }
  }
  @keyframes answer {
    from { opacity: 0; transform: scale(.94) translateY(.28em) }
    to { opacity: 1; transform: none }
  }
}
@container (max-height: 600px) {
  .scene-preview { margin-block: .45em .35em }
  .dialogue { gap: 1em }
  .guide-bubble { padding-block: .8em }
  .diagram { padding-block: .65em .4em }
}
@media (max-width: 700px) {
  .scene-preview { grid-template-columns: 1fr; gap: .5em }
  .illustration { height: 12em }
  .illustration img, .illustration svg { width: 100%; left: 0 }
  .dialogue .guide-bubble { margin-left: 4%; width: 96% }
  .dialogue .guide-bubble, .dialogue .ask-bubble { font-size: 1em; padding: .8em 1em }
}
</style>
