<script setup lang="ts">
import { ref } from 'vue'
import type { resumeProjects } from '../data/resumeProjects'

defineProps<{
  steps: typeof resumeProjects[number]['steps']
  details?: Partial<Record<keyof typeof icons, string>>
}>()

const active = ref<number>()
function dismiss(i: number) {
  if (active.value === i) active.value = undefined
}
function dismissTip(event: KeyboardEvent) {
  // 第一次 Esc 收起说明，下一次交给外层信件处理。
  if (active.value === undefined) return
  event.preventDefault()
  active.value = undefined
}

const icons = {
  ask: 'M8 5Q3 5 3 11V20Q3 25 10 25L9 32L19 25H32Q38 25 38 20V11Q38 5 32 5Z M16 12C16 6 27 7 25 13C24 16 20 15 20 19 M20 22h.2',
  product: 'M2 10L16 3L30 10L16 17Z M2 10V24L16 31L21 28M16 17V31M9 6.5L23 13.5V18M30 10V16 M33 29a8 8 0 1 1 .2-.2l6 6M24 23l3 3 5-6',
  book: 'M20 9Q12 4 2 6V29Q12 26 20 31Q28 26 38 29V6Q28 4 20 9V31 M7 12l8 2M7 17l8 2M7 22l8 2M25 14l8-2M25 19l8-2M25 24l8-2',
  picture: 'M6 3H34Q37 3 37 6V30Q37 33 34 33H6Q3 33 3 30V6Q3 3 6 3Z M9 9H31V24H9Z M9 22l8-8 9 10M22 19l4-4 5 5M22 12a1.3 1.3 0 1 1 0 .1M9 28H21M26 28H31',
  chart: 'M4 4V31H37 M10 26V20H15V26M20 26V14H25V26M30 26V9H35V26 M10 13L17 8L22 9L32 2',
  check: 'M13 6H6V33H32V6H25 M13 3H25V9H13Z M11 21L17 26L27 15',
  screen: 'M3 5H37V27H3ZM16 27L14 33H26L24 27M9 21L15 14L22 18L31 10M26 10H31V15',
  search: 'M26 24a12 12 0 1 1 .2-.2l10 10M11 12Q14 8 18 9',
  heart: 'M20 31S2 20 3 11C4 1 16 2 20 9C24 2 36 1 37 11C38 20 20 31 20 31ZM9 12Q9 9 12 9',
  file: 'M8 2H24L33 11V34H8ZM24 2V11H33M14 16H27M14 22H27M14 28H21',
}
</script>

<template>
  <ol class="project-steps" :class="{ interactive: details }" aria-label="产品流程">
    <li v-for="([icon, label], i) in steps" :key="icon" @pointerleave="$event.pointerType !== 'touch' && dismiss(i)">
      <component :is="details ? 'button' : 'div'" :type="details ? 'button' : undefined"
                 :aria-describedby="details ? 'step-tip-' + icon : undefined"
                 @pointerenter="details && $event.pointerType !== 'touch' && (active = i)"
                 @focus="details && (active = i)" @blur="dismiss(i)" @click="details && (active = i)"
                 @keydown.esc="dismissTip">
        <span aria-hidden="true">
          <svg viewBox="0 0 40 36"><path :d="icons[icon]"/></svg>
        </span>
        {{ label }}
      </component>
      <div v-if="details" v-show="active === i" :id="'step-tip-' + icon" class="step-tip" role="tooltip">
        {{ details[icon] }}
      </div>
      <svg v-if="i < steps.length - 1" class="step-arrow" viewBox="0 0 74 14" aria-hidden="true">
        <path d="M1 9Q41 2 71 8" stroke-dasharray="2 5"/><path d="M61 2L72 8L61 13"/>
      </svg>
    </li>
  </ol>
</template>

<style scoped>
.letter .project-steps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 1.6em -3% 2em;
  text-align: center;
}
li { position: relative; line-height: 1.5 }
li span { display: block; position: relative; margin: 0 auto .6em; width: 4.6em }
li span::before {
  content: '';
  position: absolute;
  inset: -20% 0;
  background: #f5ae48;
  opacity: .44;
  transform: rotate(-7deg);
  mask: url('/textures/resume/brush.webp') center / 100% 100%;
}
li:nth-child(2) span::before { background: #a095da }
li:nth-child(3) span::before { background: #85b6e9 }
li:nth-child(4) span::before { background: #ff988a }
svg {
  display: block;
  position: relative;
  margin: auto;
  width: 2.5em;
  stroke: currentColor;
  stroke-width: 1.6;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.step-arrow { position: absolute; width: 36%; top: .68em; left: 82%; color: #b27023; stroke-width: 1.2 }
.letter .project-steps.interactive { margin: 1.48em 1% .3em; font-size: 1.02em; flex: none }
.interactive li span { margin-bottom: .65em }
.interactive li span::before { opacity: .52 }
.interactive li span svg { width: 2.14em }
.interactive .step-arrow { top: .43em; pointer-events: none }
.interactive button { line-height: 1.5 }
.interactive button:hover, .interactive button:focus-visible { color: #8d4c16 }
.step-tip {
  position: absolute;
  z-index: 2;
  bottom: calc(100% + 1em);
  left: 50%;
  transform: translateX(-50%);
  width: 18em;
  padding: .8em 1.1em;
  font-size: .94em;
  line-height: 1.7;
  text-align: left;
  color: var(--ink);
  background: #fffaf0;
  border: 1px solid #cd9e59;
  border-radius: .7em;
  box-shadow: 0 .25em 1em #68401e1e;
}
.step-tip::after { content: ''; position: absolute; inset: 100% 0 auto; height: 1.2em }
li:first-child .step-tip { left: 0; transform: none }
li:last-child .step-tip { left: auto; right: 0; transform: none }
@media (max-width: 700px) {
  .letter .project-steps.interactive { font-size: .86em; margin-inline: -3% }
  .interactive { position: relative }
  .interactive li { position: static }
  .interactive .step-arrow { display: none }
  .interactive .step-tip { max-width: 100% }
}
@media (max-width: 580px) {
  .letter .project-steps { font-size: .85em; margin: 1.15em -4% 1.35em }
  li span { width: 3.4em; margin-bottom: .4em }
  svg { width: 2.15em }
  .step-arrow { width: 24%; left: 88% }
}
</style>
