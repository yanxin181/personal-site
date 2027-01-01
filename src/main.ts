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
  if (isResume) {
    const app = document.getElementById('app')!
    app.innerHTML = '<div class="resume-loading" role="status">正在打开简历…</div>'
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
    document.documentElement.classList.toggle('resume-paper-fallback', !paperLoaded)
  }
  createApp(component.default).mount('#app')
}
void mountPage()
