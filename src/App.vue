<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { createStationScene, type SceneStatus, type StationScene } from './three/createStationScene'
import { createBackgroundMusic, type BackgroundMusicState } from './audio/backgroundMusic'
import { idleArcadeTransition, type ArcadeTransitionState } from './three/arcadeTransition'
import { siteLinks } from './data/siteLinks'
import NavigationOverlay from './components/NavigationOverlay.vue'
import NavigationOrnaments from './components/NavigationLineOrnaments.vue'
import { createNavigationTransition, idleNavigationTransition, type NavigationTransitionState } from './navigationTransition'

const host = ref<HTMLDivElement>()
const musicElement = ref<HTMLAudioElement>()
const musicState = ref<BackgroundMusicState>({ enabled: true, playing: false, waitingForGesture: false })
const status = ref<SceneStatus>({ ready: false, state: 'idle', message: '正在布置站台与准备人物…' })
const failed = ref(false)
const arcadeTransition = ref(idleArcadeTransition())
const navigationTransition = ref(idleNavigationTransition())
const pageTransition = computed(() => navigationTransition.value.active ? navigationTransition.value : arcadeTransition.value)
const transitionMessage = computed(() => navigationTransition.value.active ? navigationTransition.value.message : '正在进入试玩')
let scene: StationScene | undefined, mounted = true
let music: ReturnType<typeof createBackgroundMusic> | undefined
let navigation: ReturnType<typeof createNavigationTransition> | undefined
onMounted(async () => {
  music = createBackgroundMusic(musicElement.value!, value => { musicState.value = value })
  navigation = createNavigationTransition(updateNavigationTransition)
  try {
    const result = await createStationScene(host.value!, value => { status.value = value }, updateArcadeTransition)
    if (mounted) { scene = result; scene.setNavigationLocked(navigation.active) }
    else result.dispose()
  } catch (error) {
    console.error('Station initialization failed', error)
    if (mounted) failed.value = true
  }
})
onBeforeUnmount(() => { mounted = false; navigation?.dispose(); music?.dispose(); scene?.dispose() })
function retry() { window.location.reload() }
function updateArcadeTransition(value: ArcadeTransitionState) {
  if (!mounted) return
  arcadeTransition.value = value
  if (!navigationTransition.value.active) music?.setTransitionGain(value.musicGain)
}
function updateNavigationTransition(value: NavigationTransitionState) {
  if (!mounted) return
  navigationTransition.value = value
  music?.setTransitionGain(value.musicGain); scene?.setNavigationLocked(value.active)
}
function openDestination(event: MouseEvent, url: string, message: string) {
  // Preserve the browser's native new-tab/window gestures and anchor URLs.
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (!pageTransition.value.active) navigation?.start(url, message)
}
function cancelTransition() {
  if (navigationTransition.value.active) navigation?.cancel()
  else scene?.cancelArcadeTransition()
}
</script>

<template>
  <main class="station-app" :aria-busy="!status.ready && !failed"
    :data-arcade-transition="pageTransition.active ? pageTransition.phase : undefined"
    :style="{ '--arcade-ui-opacity': pageTransition.uiOpacity }">
    <div ref="host" class="scene-host" />
    <audio ref="musicElement" class="background-music" src="/audio/exo-first-snow.mp3" preload="auto" aria-hidden="true" />
    <header class="topbar">
      <div class="brand">
        <svg class="brand-flower" viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor"><ellipse cx="24" cy="14" rx="7" ry="11"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(72 24 24)"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(144 24 24)"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(216 24 24)"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(288 24 24)"/></g><circle cx="24" cy="24" r="5" fill="#f9e8c7"/></svg>
        <div><span class="brand-name">花间站台</span><span class="brand-caption">BLOOM STATION</span></div>
      </div>
      <nav class="primary-nav" aria-label="主导航" :inert="pageTransition.active">
        <NavigationOrnaments />
        <a :href="siteLinks.game" @click="openDestination($event, siteLinks.game, '正在进入试玩')">玩游戏</a>
        <a v-if="siteLinks.resume" :href="siteLinks.resume" @click="openDestination($event, siteLinks.resume, '正在打开简历')">简历</a>
        <button v-else disabled title="简历整理中" aria-label="简历（整理中）">简历</button>
        <a :href="siteLinks.github" @click="openDestination($event, siteLinks.github, '正在打开 GitHub')">GitHub</a>
      </nav>
    </header>
    <aside class="scene-tools" aria-label="场景控制" :inert="pageTransition.active">
      <div class="scene-tools-heading">视角</div>
      <nav class="camera-controls" aria-label="场景操作">
        <button :disabled="!status.ready" @click="scene?.overview()" aria-label="返回全景"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg><span>全景</span></button>
        <button :disabled="!status.ready" @click="scene?.follow()" aria-label="跟随角色"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2M3 6V3h3M18 3h3v3"/></svg><span>跟随角色</span></button>
        <button class="greet-button" :disabled="!status.ready" @click="scene?.greet()" aria-label="打个招呼"><span aria-hidden="true">✦</span><span>打个招呼</span></button>
        <button class="music-button" data-music-control :aria-label="musicState.enabled ? '关闭背景音乐' : '开启背景音乐'" :aria-pressed="musicState.enabled" :title="musicState.waitingForGesture ? '背景音乐已开启，点击场景开始播放' : (musicState.enabled ? '关闭背景音乐' : '开启背景音乐') + ' · EXO 첫 눈'" @click="music?.toggle()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12M9 10l10-2"/><ellipse cx="6.5" cy="18" rx="2.5" ry="2"/><ellipse cx="16.5" cy="16" rx="2.5" ry="2"/><path v-if="!musicState.enabled" d="m4 4 16 16"/></svg></button>
      </nav>
    </aside>
    <div v-if="!status.ready" class="loading-layer" role="status">
      <template v-if="failed"><p class="loading-title">站台暂时未能打开</p><p>请检查浏览器是否支持 WebGL，然后重试。</p><button class="retry-button" @click="retry">重新加载</button></template>
      <template v-else><span class="loading-flower" aria-hidden="true">✿</span><p class="loading-title">一场小小的站台漫步</p><p>{{ status.message }}</p><div class="loading-line" /></template>
    </div>
    <footer v-if="status.ready" class="scene-guide">
      <div class="guide-label">PLATFORM WALK</div>
      <p class="guide-status" role="status" aria-live="polite">{{ status.message }}</p>
      <div class="guide-help"><span>点击空地或接触点前往</span><i /> <span>点击人物打招呼</span><i /><span>拖动旋转 · 滚轮缩放</span></div>
    </footer>
    <div v-if="status.ready" class="scene-caption" aria-hidden="true">只在站台上，慢慢逛一逛。</div>
    <NavigationOverlay :active="pageTransition.active" :opacity="pageTransition.veilOpacity" :message="transitionMessage"
      :cancel-label="navigationTransition.active ? '取消跳转' : '取消进入试玩'" @cancel="cancelTransition" />
  </main>
</template>
