<script setup>
// A burst of confetti from the middle of the screen: when a station opens,
// and a bigger one at the treasure. Change `at` to set one off.
import { ref, watch } from "vue";

const props = defineProps({
  at: { type: Number, default: 0 },
  big: { type: Boolean, default: false },
});
const pieces = ref([]);
const COLOURS = ["var(--accent-primary)", "var(--accent-secondary)", "var(--accent-highlight)", "#e0a106", "#5b8def"];
const SPARKS = ["✨", "⭐", "🎉"];
let timer = 0;
watch(
  () => props.at,
  () => {
    if (!props.at || matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const n = props.big ? 60 : 28;
    pieces.value = Array.from({ length: n }, (_, k) => {
      const angle = (k / n) * Math.PI * 2 + Math.random() * 0.4;
      const reach = (props.big ? 160 : 110) + Math.random() * 90;
      return {
        k,
        spark: k % 7 === 0 ? SPARKS[k % SPARKS.length] : "",
        style: {
          "--dx": `${Math.cos(angle) * reach}px`,
          "--dy": `${Math.sin(angle) * reach - 60}px`,
          "--turn": `${Math.round(Math.random() * 720 - 360)}deg`,
          background: k % 7 === 0 ? "none" : COLOURS[k % COLOURS.length],
          animationDelay: `${Math.random() * 120}ms`,
          width: `${6 + (k % 3) * 3}px`,
          height: `${10 + (k % 4) * 2}px`,
        },
      };
    });
    clearTimeout(timer);
    timer = setTimeout(() => (pieces.value = []), 1900);
  },
);
</script>

<template>
  <div v-if="pieces.length" class="burst" aria-hidden="true">
    <span v-for="p in pieces" :key="`${at}-${p.k}`" class="bit" :style="p.style">{{ p.spark }}</span>
  </div>
</template>

<style scoped>
.burst {
  position: fixed;
  left: 50%;
  top: 42%;
  width: 0;
  height: 0;
  z-index: 50;
  pointer-events: none;
}
.bit {
  position: absolute;
  border-radius: 2px;
  font-size: 18px;
  line-height: 1;
  opacity: 0;
  animation: fly 1.7s cubic-bezier(0.15, 0.7, 0.4, 1) forwards;
}
@keyframes fly {
  0% {
    opacity: 1;
    transform: translate(0, 0) rotate(0);
  }
  65% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--dx), calc(var(--dy) + 140px)) rotate(var(--turn));
  }
}
</style>
