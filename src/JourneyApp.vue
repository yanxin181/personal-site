<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SiteNavigation from './components/SiteNavigation.vue'
import NavigationOverlay from './components/NavigationOverlay.vue'
import { createNavigationTransition, idleNavigationTransition, type NavigationTransitionState } from './navigationTransition'
import { isExternalDestination } from './externalNavigation'
import { journeyEntries, type JourneyEntry, type JourneyType } from './data/journey'
import './journey.css'

const transition = ref<NavigationTransitionState>(idleNavigationTransition())
const category = ref<'全部' | JourneyType>('全部')
const activeTag = ref('')
const search = ref('')
const greetCount = ref(0)
const categories: Array<'全部' | JourneyType> = ['全部', '作品', '技术博客', '随想']
const tagTones = ['blue', 'pink', 'purple', 'gold'] as const
const fixedTagTones = new Map<string, string>([['Cocos', 'blue'], ['游戏', 'pink'], ['卡牌', 'purple'], ['作品', 'gold']])
const flipDirection = ref<'forward' | 'backward'>('forward')
const flipKey = ref(0)
const turningCategory = ref<'全部' | JourneyType>('全部')
const turningEntries = ref<JourneyEntry[]>([])
const turningCount = ref(0)
const pageSize = 4
const currentPage = ref(1)
const pagePickerOpen = ref(false)
const paginationRoot = ref<HTMLElement | null>(null)
const pagePickerButton = ref<HTMLButtonElement | null>(null)
const selectedSlug = decodeURIComponent(location.pathname.replace(/^\/journey\/?/, '').replace(/\/$/, ''))
const entry = computed(() => journeyEntries.find(item => item.slug === selectedSlug))
const tags = computed(() => [...new Set(journeyEntries.flatMap(item => item.tags))])
const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase()
  return journeyEntries.filter(item => (category.value === '全部' || item.type === category.value)
    && (!activeTag.value || item.tags.includes(activeTag.value))
    && (!term || [item.title, item.summary, item.type, ...item.tags].join(' ').toLocaleLowerCase().includes(term)))
})
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const visibleEntries = computed(() => filtered.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize))
// Reset before rendering the filtered results so a formerly valid page cannot become empty.
watch([category, activeTag, search], () => { currentPage.value = 1; pagePickerOpen.value = false }, { flush: 'sync' })
let navigation: ReturnType<typeof createNavigationTransition> | undefined
let greetTimer: ReturnType<typeof setTimeout> | undefined
let showGreeting = ref(false)
onMounted(() => { navigation = createNavigationTransition(value => { transition.value = value }); document.title = selectedSlug ? `${entry.value?.title ?? '记录未找到'} · 旅途记录` : '旅途记录 · 花间站台'; document.addEventListener('pointerdown', onOutsidePagination); document.addEventListener('keydown', onPaginationKeydown) })
onBeforeUnmount(() => { clearTimeout(greetTimer); navigation?.dispose(); document.removeEventListener('pointerdown', onOutsidePagination); document.removeEventListener('keydown', onPaginationKeydown) })
function tagToneClass(tag: string) {
  const fixedTone = fixedTagTones.get(tag)
  if (fixedTone) return `journey-tag--${fixedTone}`
  // New tags use their name rather than list position, so filtering or sorting cannot change their color.
  let hash = 0
  for (const character of tag) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0
  return `journey-tag--${tagTones[hash % tagTones.length]}`
}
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
function selectCategory(next: '全部' | JourneyType) {
  if (category.value === next) return
  // Keep the direction consistent with the order of the physical bookmarks.
  flipDirection.value = categories.indexOf(next) > categories.indexOf(category.value) ? 'forward' : 'backward'
  turningCategory.value = category.value
  turningEntries.value = visibleEntries.value
  turningCount.value = filtered.value.length
  flipKey.value++
  category.value = next
}
function selectPage(next: number, restoreFocus = false) {
  if (next < 1 || next > pageCount.value) return
  pagePickerOpen.value = false
  if (next !== currentPage.value) {
    flipDirection.value = next > currentPage.value ? 'forward' : 'backward'
    turningCategory.value = category.value
    turningEntries.value = visibleEntries.value
    turningCount.value = filtered.value.length
    flipKey.value++
    currentPage.value = next
  }
  if (restoreFocus) nextTick(() => pagePickerButton.value?.focus())
}
function onOutsidePagination(event: PointerEvent) {
  if (pagePickerOpen.value && event.target instanceof Node && !paginationRoot.value?.contains(event.target)) pagePickerOpen.value = false
}
function onPaginationKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && pagePickerOpen.value) {
    event.preventDefault()
    pagePickerOpen.value = false
    nextTick(() => pagePickerButton.value?.focus())
  }
}
</script>

<template>
  <main class="journey-page" :class="{ 'journey-page--index': !selectedSlug }" :data-arcade-transition="transition.active ? transition.phase : undefined" :style="{ '--arcade-ui-opacity': transition.uiOpacity }">
    <SiteNavigation active="journey" :locked="transition.active" @navigate="navigate" />
    <template v-if="!selectedSlug">
      <div class="journal-stage">
        <button class="journal-mascot" type="button" aria-label="和小莓打招呼" @click="greet">
          <img :key="greetCount" src="/textures/journey-xiaomei-leaning.png" alt="" />
          <span v-if="showGreeting" class="journal-greeting" role="status">嗨，欢迎来到旅途记录！</span>
        </button>
        <section class="journal-book" aria-label="浏览旅途记录">
          <div class="journal-left-page" aria-hidden="true"><span></span><span></span><span></span></div>
          <div class="journal-binding" aria-hidden="true"><i v-for="ring in 6" :key="ring"></i></div>
          <div class="journal-paper">
            <div v-if="flipKey" :key="flipKey" :class="['journal-flip-sheet', `journal-flip-${flipDirection}`]" aria-hidden="true">
              <div class="journal-header"><div><p class="journal-eyebrow">BLOOM STATION · JOURNEY NOTES</p><div class="journal-flip-title">沿途记录</div></div><div class="journal-flip-search">⌕ &nbsp; 搜索记录或标签</div></div>
              <div class="journal-filters"><div class="journal-flip-tags"><span>标签</span><span v-for="tag in tags" :key="tag" :class="tagToneClass(tag)">{{ tag }}</span></div><div class="journal-list-caption"><span>{{ turningCategory }}</span><span>{{ turningCount }} 条记录</span></div></div>
              <div v-for="item in turningEntries" :key="item.slug" class="journal-card journal-flip-card"><div class="journal-cover"><img v-if="item.cover" :src="item.cover" alt="" /><span v-if="item.coverNote">{{ item.coverNote }}</span></div><div class="journal-card-body"><div class="journal-card-title"><h2>{{ item.title }}</h2></div><p class="journal-card-summary">{{ item.summary }}</p><div class="journal-card-tags"><span v-for="tag in item.tags" :key="tag" :class="tagToneClass(tag)">{{ tag }}</span></div></div><span class="journal-card-arrow">→</span></div>
            </div>
            <div class="journal-header">
              <div><p class="journal-eyebrow">BLOOM STATION · JOURNEY NOTES</p><h1 id="journey-title">沿途记录</h1></div>
              <label class="journal-search"><span aria-hidden="true">⌕</span><span class="sr-only">搜索记录</span><input v-model="search" type="search" placeholder="搜索记录或标签" /></label>
            </div>
            <div class="journal-filters"><div v-if="tags.length" class="journal-tagrow"><span>标签</span><button v-for="tag in tags" :key="tag" :class="[tagToneClass(tag), { selected: activeTag === tag }]" :aria-pressed="activeTag === tag" @click="activeTag = activeTag === tag ? '' : tag">{{ tag }}</button><button v-if="activeTag" class="journal-clear" @click="activeTag = ''">清除标签</button></div><div class="journal-list-caption"><span>{{ category }}</span><span>{{ filtered.length }} 条记录</span></div></div>
            <div class="journal-page-window">
              <Transition :name="`journal-turn-${flipDirection}`" mode="out-in">
                <div :key="category" class="journal-records">
                  <div v-if="filtered.length" class="journal-list">
                    <a v-for="item in visibleEntries" :key="item.slug" class="journal-card" :href="`/journey/${item.slug}`" @click="navigate($event, `/journey/${item.slug}`, '正在打开旅途记录')">
                      <div class="journal-cover"><img v-if="item.cover" :src="item.cover" :alt="item.coverNote || ''" /><span v-if="item.coverNote">{{ item.coverNote }}</span></div>
                      <div class="journal-card-body"><div class="journal-card-title"><h2>{{ item.title }}</h2></div><p class="journal-card-summary">{{ item.summary }}</p><div class="journal-card-tags"><span v-for="tag in item.tags" :key="tag" :class="tagToneClass(tag)">{{ tag }}</span></div></div>
                      <span class="journal-card-arrow" aria-hidden="true">→</span>
                    </a>
                  </div>
                  <div v-else class="journal-empty"><p>{{ journeyEntries.length ? '没有找到匹配的记录，换个条件试试。' : '这里还没有留下记录，等有了新想法再和你分享。' }}</p><button v-if="activeTag || search || category !== '全部'" @click="activeTag = ''; search = ''; selectCategory('全部')">查看全部记录</button></div>
                </div>
              </Transition>
            </div>
            <nav v-if="filtered.length > 0" ref="paginationRoot" class="journal-pagination" aria-label="记录分页">
              <button class="journal-page-arrow" type="button" aria-label="上一页" :disabled="currentPage === 1" @click="selectPage(currentPage - 1)"><span aria-hidden="true">‹</span></button>
              <div class="journal-page-picker">
                <button ref="pagePickerButton" class="journal-page-indicator" type="button" aria-label="选择页码" aria-controls="journal-page-options" :aria-expanded="pagePickerOpen" @click="pagePickerOpen = !pagePickerOpen"><span>{{ String(currentPage).padStart(2, '0') }}</span><span aria-hidden="true"> / </span><span>{{ String(pageCount).padStart(2, '0') }}</span></button>
                <div v-if="pagePickerOpen" id="journal-page-options" class="journal-page-popover" :style="{ '--page-picker-width': `${Math.min(pageCount, 6) * 40 + 14}px` }" role="group" aria-label="选择记录页码">
                  <button v-for="number in pageCount" :key="number" type="button" :aria-label="`第 ${number} 页`" :aria-current="number === currentPage ? 'page' : undefined" :class="{ active: number === currentPage }" @click="selectPage(number, true)">{{ number }}</button>
                </div>
              </div>
              <button class="journal-page-arrow" type="button" aria-label="下一页" :disabled="currentPage === pageCount" @click="selectPage(currentPage + 1)"><span aria-hidden="true">›</span></button>
            </nav>
          </div>
          <div class="journal-bookmarks" role="group" aria-label="内容分类"><button v-for="(item, index) in categories" :key="item" :class="[`bookmark-${index}`, { active: category === item }]" :aria-pressed="category === item" @click="selectCategory(item)">{{ item }}</button></div>
        </section>
      </div>
    </template>
    <section v-else-if="entry" class="journey-article-wrap">
      <a class="journey-back" href="/journey" @click="navigate($event, '/journey', '正在返回旅途记录')">← 返回旅途记录</a>
      <article class="journey-article"><div class="journey-article-head"><span class="journey-type">{{ entry.type }}</span><time v-if="entry.date" :datetime="entry.date">{{ entry.date }}</time><h1>{{ entry.title }}</h1><p>{{ entry.summary }}</p><div class="journey-card-tags"><span v-for="tag in entry.tags" :key="tag" :class="tagToneClass(tag)"># {{ tag }}</span></div></div><figure v-if="entry.cover" class="journey-article-cover"><img :src="entry.cover" :alt="entry.coverNote || ''" /><figcaption v-if="entry.coverNote">{{ entry.coverNote }}</figcaption></figure><div class="journey-prose" @click="onArticleClick" v-html="entry.html"></div></article>
    </section>
    <section v-else class="journey-not-found"><h1>这篇记录还未到站</h1><a href="/journey" @click="navigate($event, '/journey', '正在返回旅途记录')">返回旅途记录</a></section>
    <footer class="journey-footer"><span>花间站台 · 旅途记录</span><a href="/" @click="navigate($event, '/', '正在返回站台')">返回站台 ↑</a></footer>
    <NavigationOverlay :active="transition.active" :opacity="transition.veilOpacity" :message="transition.message" cancel-label="取消跳转" @cancel="navigation?.cancel()" />
  </main>
</template>
