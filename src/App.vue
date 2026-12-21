<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { createStationScene, type CameraView, type SceneStatus, type StationScene } from './three/createStationScene'
import { createBackgroundMusic, type BackgroundMusicState } from './audio/backgroundMusic'
import { idleArcadeTransition, type ArcadeTransitionState } from './three/arcadeTransition'
import NavigationOverlay from './components/NavigationOverlay.vue'
import SiteNavigation from './components/SiteNavigation.vue'
import TravelerTicket from './components/TravelerTicket.vue'
import SceneControls from './components/SceneControls.vue'
import { createNavigationTransition, idleNavigationTransition, type NavigationTransitionState } from './navigationTransition'
import { siteLinks } from './data/siteLinks'

const host = ref<HTMLDivElement>()
const musicElement = ref<HTMLAudioElement>()
const musicState = ref<BackgroundMusicState>({ enabled: true, playing: false, waitingForGesture: false })
const status = ref<SceneStatus>({ ready: false, state: 'idle', message: '正在布置站台与准备人物…' })
const failed = ref(false)
const arcadeTransition = ref(idleArcadeTransition())
const navigationTransition = ref(idleNavigationTransition())
const travelerOpen = ref(false)
const arcadePopupBlocked = ref(false)
const cameraView = ref<CameraView>('overview')
const pageTransition = computed(() => navigationTransition.value.active ? navigationTransition.value : arcadeTransition.value)
const sceneDestination = computed(() => arcadeTransition.value.destination ?? { url: siteLinks.game, label: '试玩', message: '正在进入试玩' })
const transitionMessage = computed(() => navigationTransition.value.active ? navigationTransition.value.message : sceneDestination.value.message)
const sceneCancelLabel = computed(() => arcadeTransition.value.destination ? `取消打开${sceneDestination.value.label}` : '取消进入试玩')
let scene: StationScene | undefined, mounted = true
let music: ReturnType<typeof createBackgroundMusic> | undefined
let navigation: ReturnType<typeof createNavigationTransition> | undefined
let previousFocus: HTMLElement | null = null
onMounted(async () => {
  music = createBackgroundMusic(musicElement.value!, value => { musicState.value = value })
  navigation = createNavigationTransition(updateNavigationTransition)
  try {
    const result = await createStationScene(host.value!, value => { status.value = value }, updateArcadeTransition, openTraveler,
      () => { arcadePopupBlocked.value = true }, value => { if (mounted) cameraView.value = value })
    if (mounted) { scene = result; scene.setNavigationLocked(navigation.active || travelerOpen.value) }
    else result.dispose()
  } catch (error) {
    console.error('Station initialization failed', error)
    if (mounted) failed.value = true
  }
})
onBeforeUnmount(() => { mounted = false; navigation?.dispose(); music?.dispose(); scene?.dispose() })
function retry() { window.location.reload() }
function selectCamera(view: Exclude<CameraView, null>) {
  if (!scene || pageTransition.value.active || travelerOpen.value) return
  if (view === 'overview') scene.overview()
  else scene.follow()
}
function updateArcadeTransition(value: ArcadeTransitionState) {
  if (!mounted) return
  arcadeTransition.value = value
  if (!navigationTransition.value.active) music?.setTransitionGain(value.musicGain)
}
function updateNavigationTransition(value: NavigationTransitionState) {
  if (!mounted) return
  navigationTransition.value = value
  music?.setTransitionGain(value.musicGain); scene?.setNavigationLocked(value.active || travelerOpen.value)
}
function openDestination(event: MouseEvent, url: string, message: string) {
  // Preserve the browser's native new-tab/window gestures and anchor URLs.
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  if (pageTransition.value.active || navigation?.start(url, message)) event.preventDefault()
}
function cancelTransition() {
  arcadePopupBlocked.value = false
  if (navigationTransition.value.active) navigation?.cancel()
  else scene?.cancelArcadeTransition()
}
function openTraveler() {
  if (pageTransition.value.active || travelerOpen.value) return
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  travelerOpen.value = true; scene?.setNavigationLocked(true)
}
async function closeTraveler() {
  travelerOpen.value = false; scene?.setNavigationLocked(navigation?.active ?? false)
  await nextTick(); previousFocus?.focus(); previousFocus = null
}
</script>

<template>
  <main class="station-app" :aria-busy="!status.ready && !failed"
    :data-arcade-transition="pageTransition.active ? pageTransition.phase : undefined"
    :style="{ '--arcade-ui-opacity': pageTransition.uiOpacity }">
    <div ref="host" class="scene-host" :inert="travelerOpen" />
    <audio ref="musicElement" class="background-music" src="/audio/exo-first-snow.mp3" preload="auto" aria-hidden="true" />
    <SiteNavigation :inert="travelerOpen" :locked="pageTransition.active" @navigate="openDestination" />
    <SceneControls :ready="status.ready" :locked="pageTransition.active || travelerOpen" :view="cameraView" :music-state="musicState"
      @select="selectCamera" @toggle-music="music?.toggle()" />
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
      :cancel-label="navigationTransition.active ? '取消跳转' : sceneCancelLabel" :fallback-href="arcadePopupBlocked ? sceneDestination.url : undefined"
      :fallback-label="`在新标签页打开${sceneDestination.label} ↗`" @opened="cancelTransition" @cancel="cancelTransition" />
    <TravelerTicket v-if="travelerOpen" :inert="pageTransition.active" @close="closeTraveler" @navigate="openDestination" />
  </main>
</template>
