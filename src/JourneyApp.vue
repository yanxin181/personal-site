<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SiteNavigation from './components/SiteNavigation.vue'
import NavigationOverlay from './components/NavigationOverlay.vue'
import { createNavigationTransition, idleNavigationTransition, type NavigationTransitionState } from './navigationTransition'
import { isExternalDestination } from './externalNavigation'
import { journeyEntries, type JourneyType } from './data/journey'
import './journey.css'

const transition = ref<NavigationTransitionState>(idleNavigationTransition())
const category = ref<'全部' | JourneyType>('全部')
const activeTag = ref('')
const search = ref('')
const greetCount = ref(0), petalCount = ref(0)
const selectedSlug = decodeURIComponent(location.pathname.replace(/^\/journey\/?/, '').replace(/\/$/, ''))
const entry = computed(() => journeyEntries.find(item => item.slug === selectedSlug))
const tags = computed(() => [...new Set(journeyEntries.flatMap(item => item.tags))])
const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase()
  return journeyEntries.filter(item => (category.value === '全部' || item.type === category.value)
    && (!activeTag.value || item.tags.includes(activeTag.value))
    && (!term || [item.title, item.summary, item.type, ...item.tags].join(' ').toLocaleLowerCase().includes(term)))
})
let navigation: ReturnType<typeof createNavigationTransition> | undefined
let greetTimer: ReturnType<typeof setTimeout> | undefined
let showGreeting = ref(false)
onMounted(() => { navigation = createNavigationTransition(value => { transition.value = value }); document.title = selectedSlug ? `${entry.value?.title ?? '记录未找到'} · 旅途记录` : '旅途记录 · 花间站台' })
onBeforeUnmount(() => { clearTimeout(greetTimer); navigation?.dispose() })
function navigate(event: MouseEvent, url: string, message: string) {
  // Preserve native modifier-key new tabs and explicit anchor destinations.
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  if (transition.value.active || navigation?.start(url, message)) event.preventDefault()
}
function onArticleClick(event: MouseEvent) {
  const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
  if (!target || target.hasAttribute('download') || target.getAttribute('href')?.startsWith('#')) return
  if (isExternalDestination(target.href)) { target.target = '_blank'; target.rel = 'noopener noreferrer' }
  navigate(event, target.href, '正在打开链接')
}
function greet() {
  greetCount.value++; showGreeting.value = true; clearTimeout(greetTimer)
  greetTimer = setTimeout(() => { showGreeting.value = false }, 2400)
}
function burstPetals() { petalCount.value++ }
</script>

<template>
  <main class="journey-page" :data-arcade-transition="transition.active ? transition.phase : undefined" :style="{ '--arcade-ui-opacity': transition.uiOpacity }">
    <SiteNavigation active="journey" :locked="transition.active" @navigate="navigate" />
    <template v-if="!selectedSlug">
      <section class="journey-hero" aria-labelledby="journey-title">
        <div class="journey-hero-image" aria-hidden="true"></div>
        <div class="journey-hero-copy"><p class="journey-eyebrow">BLOOM STATION · JOURNEY NOTES</p><h1 id="journey-title">旅途记录</h1><p class="journey-intro">记录学习、创作和旅途中的想法。<br>把沿途的灵感，一点点收集在这里。</p></div>
        <button class="journey-mascot" type="button" aria-label="和小莓打招呼" @click="greet"><img :key="greetCount" src="/textures/journey-xiaomei.png" alt="" /><span v-if="showGreeting" class="journey-greeting" role="status">嗨，欢迎来到旅途记录！</span></button>
        <button class="journey-blossom" type="button" aria-label="轻触樱花，让花瓣飘落" @pointerenter="burstPetals" @click="burstPetals"><span aria-hidden="true">✿</span></button>
        <div :key="petalCount" class="journey-petals" aria-hidden="true"><i v-for="n in 6" :key="n" :style="{ '--i': n }"></i></div>
      </section>
      <section class="journey-content" aria-label="浏览旅途记录">
        <div class="journey-toolbar"><div class="journey-tabs" role="group" aria-label="内容分类"><button v-for="item in (['全部', '作品', '技术博客', '随想'] as const)" :key="item" :class="{ active: category === item }" :aria-pressed="category === item" @click="category = item">{{ item }}</button></div><label class="journey-search"><span aria-hidden="true">⌕</span><span class="sr-only">搜索记录</span><input v-model="search" type="search" placeholder="搜索记录或标签" /></label></div>
        <div v-if="tags.length" class="journey-tagrow"><span class="tag-label">标签</span><button v-for="tag in tags" :key="tag" :class="{ selected: activeTag === tag }" :aria-pressed="activeTag === tag" @click="activeTag = activeTag === tag ? '' : tag">{{ tag }}</button><button v-if="activeTag" class="clear-tag" @click="activeTag = ''">清除标签</button></div>
        <div class="journey-list-heading"><h2>沿途记录 <span>{{ filtered.length }}</span></h2><span>慢慢收集，慢慢分享</span></div>
        <div v-if="filtered.length" class="journey-list"><a v-for="item in filtered" :key="item.slug" class="journey-card" :href="`/journey/${item.slug}`" @click="navigate($event, `/journey/${item.slug}`, '正在打开旅途记录')"><div class="journey-card-cover"><img v-if="item.cover" :src="item.cover" :alt="item.coverNote || ''" /><span v-if="item.coverNote">{{ item.coverNote }}</span></div><div class="journey-card-body"><div class="journey-card-top"><span class="journey-type">{{ item.type }}</span><time v-if="item.date" :datetime="item.date">{{ item.date }}</time></div><h3>{{ item.title }}</h3><p>{{ item.summary }}</p><div class="journey-card-tags"><span v-for="tag in item.tags" :key="tag"># {{ tag }}</span></div></div><span class="journey-arrow" aria-hidden="true">↗</span></a></div>
        <div v-else class="journey-empty"><span aria-hidden="true">✿</span><p>{{ journeyEntries.length ? '没有找到匹配的记录，换个条件试试。' : '这里还没有留下记录，等有了新想法再和你分享。' }}</p><button v-if="activeTag || search || category !== '全部'" @click="activeTag = ''; search = ''; category = '全部'">查看全部记录</button></div>
      </section>
    </template>
    <section v-else-if="entry" class="journey-article-wrap">
      <a class="journey-back" href="/journey" @click="navigate($event, '/journey', '正在返回旅途记录')">← 返回旅途记录</a>
      <article class="journey-article"><div class="journey-article-head"><span class="journey-type">{{ entry.type }}</span><time v-if="entry.date" :datetime="entry.date">{{ entry.date }}</time><h1>{{ entry.title }}</h1><p>{{ entry.summary }}</p><div class="journey-card-tags"><span v-for="tag in entry.tags" :key="tag"># {{ tag }}</span></div></div><figure v-if="entry.cover" class="journey-article-cover"><img :src="entry.cover" :alt="entry.coverNote || ''" /><figcaption v-if="entry.coverNote">{{ entry.coverNote }}</figcaption></figure><div class="journey-prose" @click="onArticleClick" v-html="entry.html"></div></article>
    </section>
    <section v-else class="journey-not-found"><h1>这篇记录还未到站</h1><a href="/journey" @click="navigate($event, '/journey', '正在返回旅途记录')">返回旅途记录</a></section>
    <footer class="journey-footer"><span>花间站台 · 旅途记录</span><a href="/" @click="navigate($event, '/', '正在返回站台')">返回站台 ↑</a></footer>
    <NavigationOverlay :active="transition.active" :opacity="transition.veilOpacity" :message="transition.message" cancel-label="取消跳转" @cancel="navigation?.cancel()" />
  </main>
</template>
