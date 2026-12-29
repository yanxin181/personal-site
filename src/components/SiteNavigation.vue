<script setup lang="ts">
import { siteLinks } from '../data/siteLinks'
import NavigationOrnaments from './NavigationLineOrnaments.vue'
import SiteNavIcon from './SiteNavIcon.vue'
import { isExternalDestination } from '../externalNavigation'
defineProps<{ active?: 'journey' | 'resume'; locked?: boolean }>()
const emit = defineEmits<{ navigate: [event: MouseEvent, url: string, message: string] }>()
</script>

<template>
  <header class="topbar">
    <a class="brand" href="/" aria-label="返回花间站台" @click="emit('navigate', $event, '/', '正在返回站台')">
      <svg class="brand-flower" viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor"><ellipse cx="24" cy="14" rx="7" ry="11"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(72 24 24)"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(144 24 24)"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(216 24 24)"/><ellipse cx="24" cy="14" rx="7" ry="11" transform="rotate(288 24 24)"/></g><circle cx="24" cy="24" r="5" fill="#f9e8c7"/></svg>
      <div><span class="brand-name">花间站台</span><span class="brand-caption">BLOOM STATION</span></div>
    </a>
    <nav class="primary-nav" aria-label="主导航" :inert="locked">
      <NavigationOrnaments />
      <a :href="siteLinks.game" target="_blank" rel="noopener noreferrer" @click="emit('navigate', $event, siteLinks.game, '正在进入试玩')"><SiteNavIcon name="game"/>玩游戏</a>
      <a v-if="siteLinks.resume" :href="siteLinks.resume" :aria-current="active === 'resume' ? 'page' : undefined" :target="isExternalDestination(siteLinks.resume) ? '_blank' : undefined" :rel="isExternalDestination(siteLinks.resume) ? 'noopener noreferrer' : undefined" @click="emit('navigate', $event, siteLinks.resume, '正在打开简历')"><SiteNavIcon name="resume"/>简历</a>
      <button v-else disabled title="简历整理中" aria-label="简历（整理中）"><SiteNavIcon name="resume"/>简历</button>
      <a :href="siteLinks.github" target="_blank" rel="noopener noreferrer" @click="emit('navigate', $event, siteLinks.github, '正在打开 GitHub')"><SiteNavIcon name="github"/>GitHub</a>
      <a href="/journey" :aria-current="active === 'journey' ? 'page' : undefined" @click="emit('navigate', $event, '/journey', '正在打开旅途记录')"><SiteNavIcon name="journey"/>旅途记录</a>
    </nav>
  </header>
</template>
