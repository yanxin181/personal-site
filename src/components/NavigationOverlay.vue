<script setup lang="ts">
defineProps<{ active: boolean; opacity: number; message: string; cancelLabel: string; fallbackHref?: string; fallbackLabel?: string }>()
defineEmits<{ cancel: []; opened: [] }>()
</script>

<template>
  <div v-if="active" class="arcade-transition" role="status" aria-live="polite" :style="{ opacity }">
    <span class="arcade-transition-spark" aria-hidden="true">✦</span>
    <p>{{ message }}</p>
    <a v-if="fallbackHref" class="arcade-transition-cancel" :href="fallbackHref" target="_blank" rel="noopener noreferrer" @click="$emit('opened')">{{ fallbackLabel ?? '在新标签页打开试玩 ↗' }}</a>
    <button class="arcade-transition-cancel" :aria-label="cancelLabel" @click="$emit('cancel')">取消<small>Esc</small></button>
  </div>
</template>
