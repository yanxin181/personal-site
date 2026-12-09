<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { siteLinks } from '../data/siteLinks'
import { isExternalDestination } from '../externalNavigation'

const emit = defineEmits<{ close: []; navigate: [event: MouseEvent, url: string, message: string] }>()
const dialog = ref<HTMLElement>()
const closeButton = ref<HTMLButtonElement>()
onMounted(() => closeButton.value?.focus())

function handleKey(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); emit('close'); return }
  if (event.key !== 'Tab' || !dialog.value) return
  // Keep keyboard focus inside the modal until it is closed.
  const controls = [...dialog.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
  if (!controls.length) return
  const first = controls[0]!, last = controls[controls.length - 1]!
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
}
</script>

<template>
  <div class="traveler-veil" @click.self="emit('close')" @keydown="handleKey">
    <section ref="dialog" class="traveler-dialog" role="dialog" aria-modal="true" aria-labelledby="traveler-title">
      <button ref="closeButton" class="traveler-close" type="button" aria-label="关闭旅人名片" @click="emit('close')">×</button>
      <div class="ticket-body">
        <header class="ticket-header"><div class="ticket-brand"><span class="ticket-flower" aria-hidden="true">✿</span><span>花间站台<small>BLOOM STATION</small></span><i></i><span>樱花线<small>SAKURA LINE</small></span></div><div class="ticket-header-stub">铁路车票<small>RAILWAY TICKET</small></div></header>
        <div class="ticket-content">
          <div class="ticket-main">
            <div class="ticket-grid">
              <div class="ticket-field passenger"><span>旅客 <em>PASSENGER</em></span><strong id="traveler-title">小莓</strong></div>
              <div class="ticket-field from"><span>出发站 <em>FROM</em></span><strong>花间站台</strong><small>Bloom Station</small></div>
              <div class="ticket-arrow" aria-hidden="true">→</div>
              <div class="ticket-field to"><span>到达站 <em>TO</em></span><strong>探索线</strong><small>Explore Line</small></div>
              <div class="ticket-field like"><span>喜欢 <em>LIKE</em></span><strong>有趣的想法</strong></div>
              <div class="ticket-field daily"><span>日常 <em>DAILY</em></span><strong>修修 Bug</strong></div>
              <div class="ticket-field carry"><span>随身携带</span><strong>一点好奇心</strong></div>
            </div>
            <div class="ticket-story">
              <img class="ticket-illustration" src="/textures/traveler-window.png" alt="小莓从列车窗户探出身挥手的插画" />
              <div class="ticket-lines"><p class="ticket-pill"><span aria-hidden="true">♧</span> 探索：AI Agent 开发与搭建</p><p><span aria-hidden="true">✧</span> 偶尔迷路，一直升级。</p><p><span aria-hidden="true">✧</span> 遇到 Bug，先深呼吸。</p></div>
            </div>
            <div class="ticket-footer"><div class="ticket-barcode" aria-hidden="true"></div><span>花间站台 · 旅人留念</span><span class="ticket-stamp" aria-hidden="true">✿<small>BLOOM</small></span></div>
          </div>
          <aside class="ticket-stub" aria-label="下一站">
            <div class="stub-art" aria-hidden="true"><span>✿</span><svg viewBox="0 0 180 90"><path d="M4 75 Q42 48 76 65 T176 45 M0 84 Q42 57 76 74 T180 54 M40 57 L52 57 L52 38 L84 38 L84 57 M52 38 L59 29 L77 29 L84 38 M58 45 H66 M72 45 H80 M47 60 H91"/></svg></div>
            <div class="stub-links"><a :href="siteLinks.github" target="_blank" rel="noopener noreferrer" @click="emit('navigate', $event, siteLinks.github, '正在打开 GitHub')">GitHub <span aria-hidden="true">↗</span></a><a v-if="siteLinks.resume" :href="siteLinks.resume" :target="isExternalDestination(siteLinks.resume) ? '_blank' : undefined" :rel="isExternalDestination(siteLinks.resume) ? 'noopener noreferrer' : undefined" @click="emit('navigate', $event, siteLinks.resume, '正在打开简历')">简历 <span aria-hidden="true">↗</span></a><button v-else type="button" disabled title="简历整理中">简历 <small>整理中</small></button></div>
          </aside>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped src="./travelerTicket.css"></style>
