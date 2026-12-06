const FIRST_START = 40
const LOOP_START = 1
const BACKGROUND_VOLUME = .24

export interface BackgroundMusicState { enabled: boolean; playing: boolean; waitingForGesture: boolean }

/** First pass starts at 00:40; subsequent passes restart at 00:01. */
export function createBackgroundMusic(audio: HTMLAudioElement, onStateChange: (state: BackgroundMusicState) => void) {
  let disposed = false, initialSeekApplied = false, wantsPlayback = true, unlockArmed = false
  let playing = false, waitingForGesture = false
  // Enabled is the user's setting. A browser-delayed start must not display
  // that setting as off, or make the first off-switch click start playback.
  function publish() { if (!disposed) onStateChange({ enabled: wantsPlayback, playing, waitingForGesture: wantsPlayback && waitingForGesture }) }
  audio.volume = BACKGROUND_VOLUME
  // Native loop always returns to zero. Use ended so the requested repeat
  // offset can differ both from zero and from the initial forty-second seek.
  audio.loop = false

  function prepareFirstStart() {
    if (disposed || initialSeekApplied) return
    const target = Number.isFinite(audio.duration) ? Math.min(FIRST_START, Math.max(0, audio.duration - .05)) : FIRST_START
    // Before metadata this sets the default start position. Repeat the seek
    // on loadedmetadata, before decoding can begin at an unintended zero offset.
    try { audio.currentTime = target } catch { return }
    initialSeekApplied = audio.readyState >= HTMLMediaElement.HAVE_METADATA
  }
  function disarmUnlock() {
    if (!unlockArmed) return
    window.removeEventListener('pointerdown', onGesture, true)
    window.removeEventListener('keydown', onGesture, true)
    unlockArmed = false
  }
  function armUnlock() {
    if (disposed || unlockArmed || !wantsPlayback) return
    window.addEventListener('pointerdown', onGesture, true)
    window.addEventListener('keydown', onGesture, true)
    unlockArmed = true
  }
  function play() {
    if (disposed || !wantsPlayback) return
    prepareFirstStart()
    void audio.play().then(() => {
      if (disposed || !wantsPlayback) { audio.pause(); return }
      waitingForGesture = false; playing = !audio.paused; publish()
      disarmUnlock()
    }).catch((error: unknown) => {
      if (disposed) return
      const name = error instanceof DOMException ? error.name : ''
      if (name === 'AbortError') return
      playing = false; waitingForGesture = name === 'NotAllowedError'; publish()
      // Autoplay rejection is expected. Retry directly inside a trusted user
      // gesture, while leaving intentional pauses under the user's control.
      if (name === 'NotAllowedError') armUnlock()
      else disarmUnlock()
    })
  }
  function onGesture(event: Event) {
    // The music button handles its own click. Starting on its pointerdown
    // would make that same click immediately pause the newly started music.
    if (event.target instanceof Element && event.target.closest('[data-music-control]')) return
    if (event instanceof KeyboardEvent && !['Enter', ' '].includes(event.key)) return
    if (wantsPlayback && audio.paused) play()
  }
  function onPlaying() { playing = true; waitingForGesture = false; publish() }
  function onPause() { if (!(audio.ended && wantsPlayback)) { playing = false; publish() } }
  function onEnded() {
    if (disposed || !wantsPlayback) return
    audio.currentTime = LOOP_START
    play()
  }
  function onError() { if (!disposed) { playing = false; waitingForGesture = false; publish(); disarmUnlock() } }
  audio.addEventListener('loadedmetadata', prepareFirstStart)
  audio.addEventListener('playing', onPlaying)
  audio.addEventListener('pause', onPause)
  audio.addEventListener('ended', onEnded)
  audio.addEventListener('error', onError)
  publish(); armUnlock(); play()

  return {
    // Transition attenuation changes actual volume, never the user's enabled
    // setting, seek position or autoplay-unlock intent.
    setTransitionGain(gain: number) { if (!disposed) audio.volume = BACKGROUND_VOLUME * Math.min(1, Math.max(0, gain)) },
    toggle() {
      if (disposed) return
      if (wantsPlayback) {
        wantsPlayback = false; waitingForGesture = false; disarmUnlock(); audio.pause(); playing = false; publish()
      } else {
        wantsPlayback = true; waitingForGesture = false; publish()
        if (audio.error) { initialSeekApplied = false; audio.load() }
        play()
      }
    },
    dispose() {
      disposed = true; wantsPlayback = false; disarmUnlock()
      audio.removeEventListener('loadedmetadata', prepareFirstStart)
      audio.removeEventListener('playing', onPlaying)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.pause(); audio.removeAttribute('src'); audio.load()
    },
  }
}
