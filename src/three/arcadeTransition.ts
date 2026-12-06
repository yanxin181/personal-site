import { MathUtils, Mesh, MeshStandardMaterial, Vector3, type Object3D, type OrthographicCamera } from 'three'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export interface ArcadeTransitionState {
  active: boolean
  phase: 'idle' | 'settling' | 'focusing' | 'fading' | 'leaving'
  elapsed: number
  uiOpacity: number
  veilOpacity: number
  musicGain: number
}
export const idleArcadeTransition = (): ArcadeTransitionState => ({
  active: false, phase: 'idle', elapsed: 0, uiOpacity: 1, veilOpacity: 0, musicGain: 1,
})
// Quintic easing has zero velocity and acceleration at both ends: the short
// camera move should settle without a sudden start, spring or overshoot.
const ease = (value: number) => { const x = MathUtils.clamp(value, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10) }

export function createArcadeTransition(camera: OrthographicCamera, controls: OrbitControls,
  host: HTMLElement, screen: Object3D, onChange: (state: ArcadeTransitionState) => void) {
  let state = idleArcadeTransition(), reduced = false, coveredFrames = 0, consumed = false
  const fromPosition = new Vector3(), fromTarget = new Vector3(), toTarget = new Vector3()
  let fromZoom = 1, toZoom = 1, previousDamping = true, previousEnabled = true
  const screens: { material: MeshStandardMaterial; intensity: number }[] = []
  screen.traverse(object => {
    if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) {
      screens.push({ material: object.material, intensity: object.material.emissiveIntensity })
    }
  })
  function publish() { onChange({ ...state }) }
  function reset() {
    if (state.active) {
      camera.position.copy(fromPosition); controls.target.copy(fromTarget)
      camera.zoom = fromZoom; camera.updateProjectionMatrix()
      controls.enableDamping = previousDamping; controls.enabled = previousEnabled; controls.update()
    }
    screens.forEach(({ material, intensity }) => { material.emissiveIntensity = intensity })
    state = idleArcadeTransition(); coveredFrames = 0; consumed = false; publish()
  }
  return {
    get active() { return state.active },
    start(center: Vector3) {
      if (state.active) return
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      previousDamping = controls.enableDamping; previousEnabled = controls.enabled
      // Drain any residual orbit damping before taking the reversible snapshot.
      controls.enableDamping = false; controls.update(); controls.enabled = false
      fromPosition.copy(camera.position); fromTarget.copy(controls.target); fromZoom = camera.zoom
      toTarget.copy(fromTarget).lerp(center, .78)
      toZoom = Math.min(controls.maxZoom, fromZoom * (host.clientWidth < 760 ? 1.18 : 1.32))
      state = { ...idleArcadeTransition(), active: true, phase: 'settling' }; publish()
    },
    update(dt: number) {
      if (!state.active) return false
      state.elapsed += dt
      const t = state.elapsed
      const focus = reduced ? 0 : ease((t - .22) / .68)
      const veil = ease((t - (reduced ? .16 : .78)) / (reduced ? .18 : .32))
      controls.target.copy(fromTarget).lerp(toTarget, focus)
      camera.position.copy(fromPosition).addScaledVector(toTarget.clone().sub(fromTarget), focus)
      camera.zoom = MathUtils.lerp(fromZoom, toZoom, focus); camera.updateProjectionMatrix()
      screens.forEach(({ material, intensity }) => {
        material.emissiveIntensity = intensity * (1 + (reduced ? 0 : .13 * Math.sin(Math.PI * focus)))
      })
      state.uiOpacity = 1 - ease((t - (reduced ? .16 : .22)) / .2)
      state.veilOpacity = veil
      state.musicGain = 1 - ease((t - (reduced ? .08 : .7)) / (reduced ? .26 : .4))
      state.phase = veil === 1 ? 'leaving' : veil > 0 ? 'fading' : t < .22 ? 'settling' : 'focusing'
      publish()
      // Allow an opaque veil to paint for a complete frame before navigation.
      // A low frame rate must not skip straight from a translucent frame out.
      coveredFrames = veil === 1 ? coveredFrames + 1 : 0
      if (!consumed && t >= (reduced ? .4 : 1.22) && coveredFrames >= 2) { consumed = true; return true }
      return false
    },
    inspect: () => ({ ...state, zoom: camera.zoom, screenEmission: screens[0]?.material.emissiveIntensity ?? 0, reducedMotion: reduced }),
    cancel: reset,
    dispose: reset,
  }
}
