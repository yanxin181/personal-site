<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'

const props = defineProps<{ scene: 'intro' | 'dice' | 'battle' }>()
const clips = {
  intro: [['intro', '公主与恶龙对峙']],
  dice: [['dice', '命运骰子与强化卡']],
  battle: [['early', '开局 · 单发攻击'], ['late', '强化后 · 火力全开']],
} as const
const labels = { intro: '开场', dice: '掷骰过程', battle: '强化对比' }
const button = ref<HTMLButtonElement>()
const playing = ref(false)
const failed = ref(false)
const label = computed(() => (playing.value ? '暂停' : '播放') + labels[props.scene])

function pause() {
  button.value?.querySelectorAll('video').forEach(video => video.pause())
  playing.value = false
}

async function toggle() {
  if (playing.value) return pause()
  const videos = Array.from(button.value!.querySelectorAll('video'))
  // 两段战斗实录等长。用同一按钮控制，一侧播完后再点，两边都从头开始。
  if (videos.some(video => video.ended)) videos.forEach(video => { video.currentTime = 0 })
  playing.value = true
  try {
    await Promise.all(videos.map(video => video.play()))
  } catch (error) {
    // 用户在缓冲期间点了暂停，浏览器会中止原来的 play() 请求。
    if (error instanceof DOMException && error.name === 'AbortError') return
    pause()
    failed.value = true
  }
}

onBeforeUnmount(pause)
</script>

<template>
  <button ref="button" type="button" :class="['replay', scene, { playing }]"
          :aria-label="label" :disabled="failed" @click="toggle">
    <span v-for="[clip, caption] in clips[scene]" :key="clip" class="still">
      <video :src="'/textures/resume/castle/' + clip + '.mp4'"
             :poster="'/textures/resume/castle/' + clip + '.jpg'"
             preload="none" playsinline muted :aria-label="caption" @ended="pause" />
      <span v-if="scene === 'battle'" class="caption">{{ caption }}</span>
    </span>
    <span class="control">
      <svg v-if="!failed" viewBox="0 0 16 16" aria-hidden="true">
        <path :d="playing ? 'M3 2h3v12H3zM10 2h3v12h-3z' : 'M3 1.5L14 8 3 14.5z'" />
      </svg>
      {{ failed ? '暂时无法播放' : label }}
    </span>
  </button>
</template>

<style scoped>
.replay {
  position: relative;
  display: grid;
  width: 100%;
  font: inherit;
  border-radius: .5em;
}
.still { display: block; min-width: 0 }
video {
  width: 100%;
  aspect-ratio: 16/9;
  display: block;
  object-fit: cover;
  border-radius: .45em;
  background: #ebe1f1;
  box-shadow: 0 1px 3px #64422730;
}
.intro video { aspect-ratio: 608/292 }
.control {
  position: absolute;
  right: .9em;
  bottom: .9em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .45em;
  padding: .43em .95em;
  font-size: .89em;
  line-height: 1.4;
  background: #101531ca;
  color: #fffaf1;
  border-radius: 2em;
  box-shadow: inset 0 0 0 1px #ffffff6b;
}
.control svg { width: .86em; height: .86em; fill: currentColor }
.replay:hover .control { background: #192450 }
.replay.playing:not(.battle, :hover, :focus-visible) .control { opacity: 0 }
.replay.battle { grid-template-columns: 1fr 1fr; column-gap: 3%; row-gap: .6em }
.caption { display: block; margin-top: .65em; font: 1em/1.5 KaiTi, STKaiti, var(--serif); color: #344875 }
.battle .control {
  grid-column: 1 / -1;
  position: static;
  justify-self: center;
  background: transparent;
  color: var(--accent);
  font-size: 1em;
  text-decoration: underline;
  text-underline-offset: .32em;
}
.battle:hover .control { background: #fceded }
.replay:disabled { cursor: default }
</style>
