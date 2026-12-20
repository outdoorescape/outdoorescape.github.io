<script setup>
// How a knight moves, without words: a knight in the middle of a small board
// and a dot on each of the eight squares it can jump to, one jump drawn as an L.
import { computed } from "vue";

const props = defineProps({ size: { type: Number, default: 26 } }); // mm
const c = computed(() => props.size / 5);
const JUMPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const centre = (r, k) => ({ x: (k + 2.5) * c.value, y: (r + 2.5) * c.value });
const dots = computed(() => JUMPS.map(([r, k]) => centre(r, k)));
// One jump traced: two squares up, one to the right.
const ell = computed(() => {
  const a = centre(0, 0);
  const b = centre(-2, 0);
  const e = centre(-2, 1);
  return `${a.x},${a.y} ${b.x},${b.y} ${e.x},${e.y}`;
});
</script>

<template>
  <svg class="moves" :width="`${size}mm`" :height="`${size}mm`" :viewBox="`0 0 ${size} ${size}`">
    <template v-for="r in 5" :key="r">
      <rect
        v-for="k in 5" :key="k"
        :x="(k - 1) * c" :y="(r - 1) * c" :width="c" :height="c"
        :fill="(r + k) % 2 ? '#d9d9d9' : '#fff'"
      />
    </template>
    <rect x="0" y="0" :width="size" :height="size" fill="none" stroke="#000" :stroke-width="c * 0.04" />
    <polyline :points="ell" fill="none" stroke="#555" :stroke-width="c * 0.06" stroke-dasharray="0.6 0.5" />
    <circle v-for="(d, i) in dots" :key="i" :cx="d.x" :cy="d.y" :r="c * 0.18" fill="#000" />
    <text :x="2.5 * c" :y="2.5 * c" :font-size="c * 1.05" text-anchor="middle" dominant-baseline="central" class="piece">♞</text>
  </svg>
</template>

<style scoped>
.moves {
  display: block;
  direction: ltr;
}
.piece {
  font-family: "DejaVu Sans", "Segoe UI Symbol", "Noto Sans Symbols 2", serif;
}
</style>
