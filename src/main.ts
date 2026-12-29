import { createApp } from 'vue'
import './style.css'

// Keep the heavy Three.js scene out of the reading page's initial bundle.
async function mountPage() {
  const component = location.pathname === '/resume' || location.pathname === '/resume/'
    ? await import('./ResumeApp.vue')
    : location.pathname === '/journey' || location.pathname.startsWith('/journey/')
      ? await import('./JourneyApp.vue') : await import('./App.vue')
  createApp(component.default).mount('#app')
}
void mountPage()
