import { createApp } from 'vue'
import './style.css'

// The paper is a CSS border image, so Vue can otherwise show dark text before
// the image arrives. Resolve on failure or timeout as well to avoid a stuck page.
function loadResumeImage(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image()
    let finished = false
    const finish = (loaded: boolean) => {
      if (finished) return
      finished = true
      window.clearTimeout(timeout)
      resolve(loaded)
    }
    const timeout = window.setTimeout(() => finish(false), 5000)
    image.onload = () => {
      // Older browsers may not implement decode; onload is enough for them.
      if (typeof image.decode !== 'function') return finish(true)
      void image.decode().catch(() => {}).finally(() => finish(true))
    }
    image.onerror = () => finish(false)
    image.src = url
  })
}

// Keep the heavy Three.js scene out of the reading page's initial bundle.
async function mountPage() {
  const isResume = location.pathname === '/resume' || location.pathname === '/resume/'
  let cancelled = false
  const loadingEvents = new AbortController()
  if (isResume) {
    const app = document.getElementById('app')!
    app.innerHTML = '<div class="arcade-transition resume-loading"><span class="arcade-transition-spark" aria-hidden="true">✦</span><p role="status">正在打开简历</p><button class="arcade-transition-cancel" aria-label="取消跳转">取消<small>Esc</small></button></div>'
    const cancel = () => {
      if (cancelled) return
      cancelled = true
      loadingEvents.abort()
      // Only return through browser history when this navigation came from our
      // site; a directly opened resume should return to the station instead.
      const fromSite = document.referrer && new URL(document.referrer).origin === location.origin
      if (fromSite && history.length > 1) history.back()
      else location.replace('/')
    }
    app.querySelector('button')!.addEventListener('click', cancel, { signal: loadingEvents.signal })
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') { event.preventDefault(); cancel() }
    }, { signal: loadingEvents.signal })
    // A cancelled page restored from the back-forward cache must be usable.
    window.addEventListener('pageshow', (event) => {
      if (cancelled && event.persisted) location.reload()
    })
  }
  const images = isResume
    // These images are visible in the initial viewport; below-the-fold and
    // interaction-only images can continue loading without holding up the page.
    ? Promise.all([
      loadResumeImage('/textures/resume/paper.webp'),
      loadResumeImage('/textures/resume/sky.webp'),
      loadResumeImage('/textures/resume/stamp.webp'),
      loadResumeImage('/textures/resume/brush.webp'),
    ])
    : null
  const component = isResume
    ? await import('./ResumeApp.vue')
    : location.pathname === '/journey' || location.pathname.startsWith('/journey/')
      ? await import('./JourneyApp.vue') : await import('./App.vue')
  if (images) {
    const [paperLoaded] = await images
    // Font loading must not keep the page hidden indefinitely on a slow device.
    if (document.fonts) {
      await Promise.race([document.fonts.ready, new Promise<void>((resolve) => window.setTimeout(resolve, 5000))])
    }
    if (cancelled) return
    document.documentElement.classList.toggle('resume-paper-fallback', !paperLoaded)
  }
  loadingEvents.abort()
  createApp(component.default).mount('#app')
}
void mountPage()
