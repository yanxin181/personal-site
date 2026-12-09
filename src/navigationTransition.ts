import { idleArcadeTransition, type ArcadeTransitionState } from './three/arcadeTransition'
import { isExternalDestination, openExternalDestination } from './externalNavigation'

export interface NavigationTransitionState extends ArcadeTransitionState { message: string }
export const idleNavigationTransition = (): NavigationTransitionState => ({ ...idleArcadeTransition(), message: '' })
const ease = (value: number) => { const x = Math.max(0, Math.min(1, value)); return x * x * x * (x * (x * 6 - 15) + 10) }

/** A page-level fade works even while the WebGL scene is still loading. */
export function createNavigationTransition(onChange: (state: NavigationTransitionState) => void) {
  let state = idleNavigationTransition(), frame = 0, previousTime = 0, coveredFrames = 0
  let destination = '', consumed = false, reduced = false, disposed = false
  let sourceFocus: HTMLElement | null = null
  function publish() { if (!disposed) onChange({ ...state }) }
  function reset() {
    cancelAnimationFrame(frame); frame = 0; previousTime = 0; coveredFrames = 0; consumed = false
    destination = ''; state = idleNavigationTransition(); publish()
    const restoreFocus = sourceFocus; sourceFocus = null
    // Let Vue remove inert before returning keyboard focus to the source link.
    queueMicrotask(() => { if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true }) })
  }
  function cancel() {
    // The old document can remain visible while an external server responds.
    // Stop that pending navigation as well as clearing the visual transition.
    if (consumed) window.stop()
    reset()
  }
  function onKey(event: KeyboardEvent) {
    if (event.key === 'Escape' && state.active) { event.preventDefault(); cancel() }
  }
  function onPageShow() { if (state.active) reset() }
  function animate(time: number) {
    if (!state.active || disposed) return
    const dt = previousTime ? Math.min((time - previousTime) / 1000, .1) : 0
    previousTime = time
    if (!document.hidden) {
      state.elapsed += dt
      const fade = ease(state.elapsed / (reduced ? .18 : .32))
      state.uiOpacity = 1 - ease(state.elapsed / (reduced ? .18 : .2))
      state.veilOpacity = fade; state.musicGain = 1 - fade
      state.phase = fade === 1 ? 'leaving' : 'fading'; publish()
      coveredFrames = fade === 1 ? coveredFrames + 1 : 0
      // Keep the message briefly readable, and paint the opaque shared overlay
      // before replacing the document. No remote loading percentage is implied.
      if (!consumed && state.elapsed >= (reduced ? .45 : .8) && coveredFrames >= 2) {
        consumed = true; window.location.assign(destination); return
      }
    }
    frame = requestAnimationFrame(animate)
  }
  window.addEventListener('keydown', onKey)
  window.addEventListener('pageshow', onPageShow)
  return {
    get active() { return state.active },
    start(url: string, message: string) {
      if (disposed || state.active) return false
      if (isExternalDestination(url)) return openExternalDestination(url, message)
      sourceFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      destination = url; reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      state = { ...idleNavigationTransition(), active: true, phase: 'fading', message }
      publish(); frame = requestAnimationFrame(animate)
      return true
    },
    cancel,
    dispose() {
      reset(); disposed = true
      window.removeEventListener('keydown', onKey); window.removeEventListener('pageshow', onPageShow)
    },
  }
}
