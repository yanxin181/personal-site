<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { BackgroundMusicState } from '../audio/backgroundMusic'
import type { CameraView } from '../three/createStationScene'
import { FOCUS_SECONDS, TOTAL_FOCUS_SECONDS, sampleViewfinderFocus } from '../ui/viewfinderFocus'

const props = defineProps<{ ready: boolean; locked: boolean; view: CameraView; musicState: BackgroundMusicState }>()
const emit = defineEmits<{ select: [view: Exclude<CameraView, null>]; toggleMusic: [] }>()
const elapsed = ref<number | null>(null), reducedMotion = ref(false), announcement = ref('')
const focus = computed(() => sampleViewfinderFocus(elapsed.value, reducedMotion.value))
const modes = [{ id: 'overview', label: '全景', aria: '返回全景' }, { id: 'follow', label: '跟随角色', aria: '跟随角色' }] as const
const corners = [
  { id: 'tl', x: -1, y: -1, path: 'M1 22V12Q1 1 12 1H33' },
  { id: 'tr', x: 1, y: -1, path: 'M211 1H232Q243 1 243 12V22' },
  { id: 'br', x: 1, y: 1, path: 'M243 48V58Q243 69 232 69H211' },
  { id: 'bl', x: -1, y: 1, path: 'M33 69H12Q1 69 1 58V48' },
]
const musicTitle = computed(() => props.musicState.waitingForGesture ? '背景音乐已开启，点击场景开始播放'
  : `${props.musicState.enabled ? '关闭背景音乐' : '开启背景音乐'} · EXO 첫 눈`)
let frame = 0, generation = 0, media: MediaQueryList | undefined

function stop() {
  generation++; cancelAnimationFrame(frame); frame = 0; elapsed.value = null
}
function selectView(view: Exclude<CameraView, null>) {
  if (!props.ready || props.locked) return
  // A preference change event may arrive after the next keyboard gesture.
  // Read its current value before deciding whether this click should animate.
  reducedMotion.value = media?.matches ?? reducedMotion.value
  stop(); emit('select', view)
  const label = view === 'follow' ? '跟随角色' : '全景'
  announcement.value = `正在切换到${label}`
  if (reducedMotion.value) { announcement.value = `已切换到${label}`; return }
  const token = generation, started = performance.now()
  elapsed.value = 0
  const update = (now: number) => {
    if (token !== generation) return
    elapsed.value = (now - started) / 1000
    if (elapsed.value >= FOCUS_SECONDS) announcement.value = `已切换到${label}`
    if (elapsed.value < TOTAL_FOCUS_SECONDS) frame = requestAnimationFrame(update)
    else { frame = 0; elapsed.value = TOTAL_FOCUS_SECONDS }
  }
  frame = requestAnimationFrame(update)
}
function updateMotionPreference() {
  reducedMotion.value = media?.matches ?? false
  if (reducedMotion.value) stop()
}
function onVisibilityChange() { if (document.hidden) stop() }
// A new click cancels the previous sequence. Modal/navigation locks and manual
// camera movement also stop it, so an old green light cannot resume afterward.
watch(() => [props.locked, props.ready] as const, ([locked, ready]) => { if (locked || !ready) stop() })
watch(() => props.view, view => { if (view === null) { stop(); announcement.value = '已切换到自由视角' } })
onMounted(() => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)'); updateMotionPreference()
  media.addEventListener('change', updateMotionPreference)
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  stop(); media?.removeEventListener('change', updateMotionPreference)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<template>
  <aside class="scene-tools scene-control-dock" aria-label="场景控制" :inert="locked" :data-focus-phase="focus.phase">
    <div class="viewfinder" :style="{ '--lock': focus.lock }">
      <span class="focus-lamp" :data-hue="focus.lampHue" :style="{ '--lamp-strength': focus.lampStrength }" aria-hidden="true" />
      <svg class="viewfinder-frame" viewBox="0 0 244 70" fill="none" aria-hidden="true">
        <g v-for="corner in corners" :key="corner.id" class="frame-corner" :transform="`translate(${corner.x * focus.offset} ${corner.y * focus.offset})`" :style="{ opacity: focus.opacity }">
          <path :d="corner.path" class="corner-base" /><path :d="corner.path" class="corner-warm" />
        </g>
        <path d="M41 1H103M141 1H203M41 69H101M143 69H203" class="frame-connecting-line" />
      </svg>
      <div class="viewfinder-legend" aria-hidden="true">视角</div>
      <nav class="camera-controls viewfinder-modes" aria-label="视角">
        <button v-for="mode in modes" :key="mode.id" class="mode-button" :class="{ selected: view === mode.id }" :data-mode="mode.id"
          :disabled="!ready || locked" :aria-label="mode.aria" :aria-pressed="view === mode.id" @click="selectView(mode.id)">
          <svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path v-if="mode.id === 'overview'" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
            <template v-else><circle cx="12" cy="8" r="3" /><path d="M6 20v-2a6 6 0 0 1 12 0v2M3 6V3h3M18 3h3v3" /></template>
          </svg>
          <span>{{ mode.label }}</span>
          <!-- Reserve the flower's space in both modes to keep labels stable. -->
          <svg class="mode-flower" viewBox="0 0 14 16" fill="none" aria-hidden="true">
            <path d="M3 14Q5 12 6 10" class="flower-stem" />
            <g class="flower-petals"><path d="M6 11C1 10 0 5 3 3C4 2 5 3 5 4C5 1 8 0 9 3C11 6 9 10 6 11Z" /><path d="M6 11C6 7 9 3 11 4C13 4 13 6 11 7C14 8 12 11 10 12C8 13 7 12 6 11Z" /><path d="M6 11C3 8 4 4 6 3C8 2 9 4 8 5C10 6 9 9 6 11Z" /></g>
            <path d="M7 10L8.5 7.5M7 10L5.6 7.8" class="flower-stamens" /><circle cx="7" cy="10" r=".8" class="flower-center" />
          </svg>
        </button>
      </nav>
    </div>
    <button class="music-button scene-music" data-music-control :aria-label="musicState.enabled ? '关闭背景音乐' : '开启背景音乐'"
      :aria-pressed="musicState.enabled" :title="musicTitle" :disabled="locked" @click="emit('toggleMusic')">
      <svg class="music-ring" viewBox="0 0 50 50" fill="none" aria-hidden="true">
        <circle cx="25" cy="25" r="22.5" class="music-outer-ring" /><circle cx="25" cy="25" r="17.5" class="music-inner-ring" />
        <path class="music-accent" d="M20.6 2.9A22.5 22.5 0 0 1 29.4 2.9" /><circle class="music-accent-dot" cx="25" cy="2.5" r="1.2" />
      </svg>
      <svg class="control-icon music-note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12M9 10l10-2" /><ellipse cx="6.5" cy="18" rx="2.5" ry="2" /><ellipse cx="16.5" cy="16" rx="2.5" ry="2" /><path v-if="!musicState.enabled" d="m4 4 16 16" /></svg>
    </button>
    <span class="control-announcement" role="status" aria-live="polite">{{ announcement }}</span>
  </aside>
</template>

<style scoped>
/* Local selectors override the retired panel rules without changing their
   comments or the shared station/reading-page navigation styling. */
.scene-tools.scene-control-dock{position:absolute;z-index:2;left:auto;right:32px;bottom:calc(28px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:14px;width:max-content;padding:0;border:0;border-radius:0;background:none;backdrop-filter:none;box-shadow:none;opacity:var(--arcade-ui-opacity,1)}
.viewfinder{position:relative;isolation:isolate;width:244px;height:70px;padding:13px 20px}
.viewfinder:before{content:"";position:absolute;inset:4px;z-index:-1;border-radius:11px;background:linear-gradient(115deg,#3e314e57,#2d263c70);filter:blur(2px);pointer-events:none}
.viewfinder-frame{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.corner-base{stroke:#eadfd8;stroke-width:.85;stroke-linecap:round}
.corner-warm{stroke:#f0d3a2;stroke-width:1;stroke-linecap:round;opacity:var(--lock);filter:drop-shadow(0 0 2px #ead3a125)}
.frame-connecting-line{stroke:#eadfd8;stroke-opacity:.14;stroke-width:.7}
.viewfinder-legend{position:absolute;left:0;right:0;top:-6px;text-align:center;color:#cfc1d4;font-size:10px;line-height:16px;letter-spacing:.15em;pointer-events:none}
.scene-control-dock .viewfinder-modes{position:relative;display:flex;align-items:center;justify-content:flex-start;flex-wrap:nowrap;gap:8px;max-width:none}
.viewfinder-modes .mode-button{position:relative;isolation:isolate;display:flex;align-items:center;justify-content:center;gap:6px;min-width:82px;height:44px;min-height:44px;padding:10px 7px;border:0;border-radius:0;background:transparent;backdrop-filter:none;color:#e6dcec;font-size:13px;line-height:20px;letter-spacing:.025em;white-space:nowrap;touch-action:manipulation;transition:color .18s}
.viewfinder-modes .mode-button[data-mode="follow"]{min-width:110px}
.viewfinder-modes .mode-button.selected{color:#f3dbaa;font-weight:500}
.viewfinder-modes .mode-button.selected:after{content:"";position:absolute;inset:2px 1px;z-index:-1;border-radius:9px;background:radial-gradient(ellipse at 33% 50%,#e6cc941b,transparent 78%);pointer-events:none}
.viewfinder-modes .mode-button:hover:not(:disabled){background:transparent;color:#f3dbaa}
.control-icon{display:block;width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round}
.viewfinder-modes .control-icon{width:16px;height:16px}
.mode-flower{display:block;width:12px;height:14px;flex:none;opacity:0;transform:translateY(-1px) rotate(-10deg);pointer-events:none}
.selected .mode-flower{opacity:1}
.flower-stem{stroke:#d3bd9c;stroke-opacity:.52;stroke-width:.65;stroke-linecap:round}
.flower-petals{stroke:#e9c7d7;stroke-width:.7;stroke-linejoin:round;fill:#eab0ca2b}
.flower-stamens{stroke:#e9d2a0;stroke-width:.6;stroke-linecap:round}.flower-center{fill:#e9d2a0}
.focus-lamp{position:absolute;z-index:2;right:14px;top:8px;width:5px;height:5px;border:.6px solid #e4cfdd38;border-radius:50%;background:#413446;pointer-events:none;--lamp-color:#fff1f8;--lamp-halo:#efb8d4}
.focus-lamp[data-hue="green"]{--lamp-color:#8dd9a0;--lamp-halo:#69bc86}
.focus-lamp:after{content:"";position:absolute;inset:0;border-radius:50%;background:var(--lamp-color);opacity:var(--lamp-strength);box-shadow:0 0 4px var(--lamp-halo),0 0 8px color-mix(in srgb,var(--lamp-halo) 30%,transparent)}
.scene-control-dock .scene-music{position:relative;display:flex;justify-content:center;align-items:center;flex:none;width:50px;min-width:50px;height:50px;min-height:50px;padding:15px;border:0;border-radius:50%;background:radial-gradient(circle,#342a426b,transparent 72%);backdrop-filter:none;color:#e7d6e2;touch-action:manipulation}
.music-ring{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.music-note{width:16px;height:16px}
.music-outer-ring{stroke:#e6d9df;stroke-opacity:.32;stroke-width:.8}.music-inner-ring{stroke:#e6d9df;stroke-opacity:.1;stroke-width:.6}
.music-accent{stroke:#ebd3a3;stroke-width:1.1;stroke-linecap:round}.music-accent-dot{fill:#ebd3a3}
.scene-music[aria-pressed="false"]{opacity:.5}.scene-music[aria-pressed="false"] .music-accent,.scene-music[aria-pressed="false"] .music-accent-dot{opacity:0}
.mode-button:focus-visible,.scene-music:focus-visible{outline:2px solid #ebd29d;outline-offset:3px}
.mode-button:focus-visible{border-radius:5px}
.control-announcement{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media(max-width:1240px) and (min-width:761px){.scene-tools.scene-control-dock{right:24px}}
@media(max-width:760px){.scene-tools.scene-control-dock{left:auto;right:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));gap:12px}.viewfinder{width:220px;height:66px;padding:11px 18px}.viewfinder-modes .mode-button{min-width:74px;font-size:12px;padding:10px 4px}.viewfinder-modes .mode-button[data-mode="follow"]{min-width:102px}.scene-control-dock .scene-music{width:44px;min-width:44px;height:44px;min-height:44px;padding:12px}}
@media(prefers-reduced-motion:reduce){.viewfinder-modes .mode-button{transition:none}}
</style>
