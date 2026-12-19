<script setup>
// Draws one symbol from symbols.js at a given size (mm).
import { computed } from "vue";

const props = defineProps({
  symbol: { type: Object, required: true },
  size: { type: Number, default: 10 },
});

const P = 0.12; // padding inside the unit square
const sc = (v) => P + v * (1 - 2 * P);

const polygon = (n, rot = -90, cy = 0.5, r = 0.4) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${0.5 + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(" ");

const outline = computed(() => {
  switch (props.symbol.outline) {
    case "triangle":
      // Larger and lower, so the mark has room inside.
      return { tag: "polygon", attrs: { points: polygon(3, -90, 0.6, 0.5) } };
    case "square":
      return { tag: "rect", attrs: { x: 0.12, y: 0.12, width: 0.76, height: 0.76 } };
    case "diamond":
      return { tag: "polygon", attrs: { points: polygon(4) } };
    case "hexagon":
      return { tag: "polygon", attrs: { points: polygon(6, 0) } };
    default:
      return { tag: "circle", attrs: { cx: 0.5, cy: 0.5, r: 0.4 } };
  }
});
// In a triangle the mark sits at its centre, lower than the square's.
const cy = computed(() => (props.symbol.outline === "triangle" ? 0.62 : 0.5));
</script>

<template>
  <svg class="glyph" :width="`${size}mm`" :height="`${size}mm`" viewBox="0 0 1 1">
    <template v-if="symbol.lines">
      <line
        v-for="(l, i) in symbol.lines" :key="i"
        :x1="sc(l[0])" :y1="sc(l[1])" :x2="sc(l[2])" :y2="sc(l[3])"
      />
      <circle
        v-if="symbol.dot"
        :cx="sc(symbol.dotAt ? symbol.dotAt[0] : 0.5)" :cy="sc(symbol.dotAt ? symbol.dotAt[1] : 0.5)" r="0.07"
        class="filled"
      />
    </template>
    <template v-else>
      <component :is="outline.tag" v-bind="outline.attrs" :class="{ filled: symbol.mark === 'fill' }" />
      <circle v-if="symbol.mark === 'dot'" cx="0.5" :cy="cy" r="0.07" class="filled" />
      <line v-if="symbol.mark === 'bar' || symbol.mark === 'cross'" x1="0.36" :y1="cy" x2="0.64" :y2="cy" />
      <line v-if="symbol.mark === 'cross'" x1="0.5" :y1="cy - 0.14" x2="0.5" :y2="cy + 0.14" />
      <circle v-if="symbol.mark === 'ring'" cx="0.5" :cy="cy" r="0.13" />
    </template>
  </svg>
</template>

<style scoped>
.glyph {
  display: inline-block;
  vertical-align: middle;
  overflow: visible;
}
.glyph * {
  fill: none;
  stroke: #000;
  stroke-width: 0.07;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.glyph .filled {
  fill: #000;
}
</style>
