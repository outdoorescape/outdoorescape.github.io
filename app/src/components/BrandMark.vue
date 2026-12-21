<script setup>
// The Outdoor Escape mark (compass ring, mountain and needle), in the
// theme's colours. On a dark bar it sits on a light plate so it shows.
defineProps({ size: { type: Number, default: 28 } });
</script>

<template>
  <svg class="mark" :width="size" :height="size" viewBox="0 0 44 44" aria-hidden="true">
    <rect width="44" height="44" rx="12" fill="var(--bg-canvas)" />
    <g transform="translate(8 8) scale(0.7778)" fill="none">
      <circle cx="18" cy="18" r="14.5" stroke="var(--accent-highlight)" stroke-width="2" stroke-dasharray="3 2" />
      <path d="M18 3.5V6.5M18 29.5V32.5M3.5 18H6.5M29.5 18H32.5" stroke="var(--ink-primary)" stroke-width="1.8" stroke-linecap="round" />
      <path d="M8.5 24.5L15 13.5L19.2 19.8L22.5 15.2L27.5 24.5H8.5Z" fill="var(--accent-primary)" stroke="var(--ink-primary)" stroke-width="1.4" stroke-linejoin="round" />
      <polygon points="18,7 20.2,13 18,11.5 15.8,13" fill="var(--accent-highlight)" />
    </g>
  </svg>
</template>

<style scoped>
.mark {
  display: block;
  flex-shrink: 0;
}
</style>
