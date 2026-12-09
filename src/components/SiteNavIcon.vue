<script setup lang="ts">
defineProps<{ name: 'game' | 'resume' | 'github' | 'journey' }>()
</script>

<template>
  <svg class="site-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="name === 'game'"><path d="M8 7h8c2 0 3.3 1.2 3.8 3.2l1.1 4.8c.5 2.2-1.4 3.7-3.1 2.5L15 15H9l-2.8 2.5c-1.7 1.2-3.6-.3-3.1-2.5l1.1-4.8C4.7 8.2 6 7 8 7Z"/><path d="M8 9.5v4M6 11.5h4M16 10.5h.01M18 12.5h.01"/></template>
    <template v-else-if="name === 'resume'"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/></template>
    <template v-else-if="name === 'github'"><path d="M12 3a9 9 0 0 0-2.8 17.55v-2.3c-2 .45-2.4-.85-2.4-.85-.34-.86-.82-1.09-.82-1.09-.67-.46.05-.45.05-.45.74.05 1.13.76 1.13.76.66 1.12 1.72.8 2.14.61.07-.48.26-.8.47-.98-1.6-.18-3.28-.8-3.28-3.56 0-.79.28-1.44.74-1.94-.08-.18-.32-.92.07-1.91 0 0 .6-.2 1.97.74a6.85 6.85 0 0 1 3.58 0c1.36-.93 1.96-.74 1.96-.74.4.99.15 1.73.08 1.91.46.5.73 1.15.73 1.94 0 2.77-1.68 3.37-3.29 3.55.26.22.49.67.49 1.35v2.96A9 9 0 0 0 12 3Z"/></template>
    <template v-else><path d="M3.5 5.5c3.2-1.4 6-.8 8.5 1v13c-2.5-1.8-5.3-2.4-8.5-1zM20.5 5.5c-3.2-1.4-6-.8-8.5 1v13c2.5-1.8 5.3-2.4 8.5-1z"/></template>
  </svg>
</template>
