<script setup lang="ts">
defineProps<{ active: boolean; opacity: number; message: string; cancelLabel: string }>()
defineEmits<{ cancel: [] }>()
</script>

<template>
  <div v-if="active" class="arcade-transition" role="status" aria-live="polite" :style="{ opacity }">
    <span class="arcade-transition-spark" aria-hidden="true">✦</span>
    <p>{{ message }}</p>
    <button class="arcade-transition-cancel" :aria-label="cancelLabel" @click="$emit('cancel')">取消<small>Esc</small></button>
  </div>
</template>
