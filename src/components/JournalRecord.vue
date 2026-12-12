<script setup lang="ts">
import type { JourneyEntry } from '../data/journey'

// The page being turned and the live link share one layout, including undated notes.
defineProps<{
  item: JourneyEntry & { number: number; topics: { name: string; tone: string }[] }
}>()
</script>

<template>
  <div class="journal-cover">
    <img v-if="item.cover" :src="item.cover" :alt="item.coverNote || ''" :title="item.coverNote" />
  </div>
  <div class="journal-card-body">
    <h2>{{ item.title }}</h2>
    <p class="journal-card-summary">{{ item.summary }}</p>
    <div v-if="item.topics.length" class="journal-card-tags">
      <span v-for="tag in item.topics" :key="tag.name" :class="tag.tone"># {{ tag.name }}</span>
    </div>
  </div>
  <div class="journal-card-edge">
    <time v-if="item.date" :datetime="item.date">{{ item.date.replace(/-/g, '.') }}</time>
    <span v-else class="journal-folio"><i>No.</i> {{ String(item.number).padStart(2, '0') }}</span>
    <svg class="journal-card-arrow" aria-hidden="true" width="32" height="14" viewBox="0 0 32 14" fill="none">
      <path d="M1 7h29m-6-5 6 5-6 5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </div>
</template>
