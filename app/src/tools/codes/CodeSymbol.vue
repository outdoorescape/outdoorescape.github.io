<script setup>
// One letter in Morse (dots and dashes), Braille (2 × 3 cells) or tap code
// (row taps over column taps). `u` is the base size in mm.
// For embossing, Braille uses real braille spacing, mirrored so that dots
// poked from the back of the sheet read correctly on the front.
import { computed } from "vue";
import { brailleDots } from "./codes.js";

const props = defineProps({
  code: { type: String, required: true }, // morse | braille | tap
  sym: { type: [String, Array], required: true },
  u: { type: Number, default: 3 },
  showEmpty: { type: Boolean, default: true }, // Braille: faint marks for the unraised dots
  emboss: { type: Boolean, default: false }, // Braille: real size, mirrored, as poke marks
  rtl: { type: Boolean, default: false }, // Morse and tap: marks run right to left, as Hebrew is written
});

// Braille geometry: dot pitch, dot radius, gap between cells of one letter.
const br = computed(() =>
  props.emboss ? { p: 2.5, r: 0.35, gap: 6.2 - 2.5, pad: 0.6 } : { p: 1.5 * props.u, r: 0.5 * props.u, gap: 1.3 * props.u, pad: 0.5 * props.u },
);

const shape = computed(() => {
  const u = props.u;
  if (props.code === "morse") {
    const marks = [];
    let x = 0;
    for (const m of props.sym) {
      const w = m === "." ? u : 3 * u;
      marks.push({ kind: m === "." ? "dot" : "dash", x, w });
      x += w + u;
    }
    const w = Math.max(0, x - u);
    if (props.rtl) marks.forEach((m) => (m.x = w - m.x - m.w));
    return { w, h: u, marks };
  }
  if (props.code === "tap") {
    const [row, col] = props.sym;
    const step = 1.5 * u;
    const dots = [];
    for (let i = 0; i < row; i++) dots.push({ cx: u / 2 + i * step, cy: u / 2 });
    for (let i = 0; i < col; i++) dots.push({ cx: u / 2 + i * step, cy: u / 2 + 1.9 * u });
    const w = (Math.max(row, col) - 1) * step + u;
    if (props.rtl) dots.forEach((d) => (d.cx = w - d.cx)); // taps start from the right, as Hebrew reads
    return { w, h: 2.9 * u, dots };
  }
  // Braille
  const { p, r, gap, pad } = br.value;
  const cellW = p + 2 * pad;
  const cells = props.emboss ? [...props.sym].reverse() : props.sym;
  const dots = [];
  cells.forEach((cell, k) => {
    const raised = new Set(brailleDots(cell));
    for (let d = 1; d <= 6; d++) {
      let col = d <= 3 ? 0 : 1;
      if (props.emboss) col = 1 - col; // seen from the back
      dots.push({
        cx: k * (cellW + gap) + pad + col * p,
        cy: pad + ((d - 1) % 3) * p,
        on: raised.has(d),
        r,
      });
    }
  });
  return { w: cells.length * cellW + (cells.length - 1) * gap, h: 2 * p + 2 * pad, dots };
});
</script>

<template>
  <svg class="code-sym" :width="`${shape.w}mm`" :height="`${shape.h}mm`" :viewBox="`0 0 ${shape.w} ${shape.h}`">
    <template v-if="code === 'morse'">
      <template v-for="(m, i) in shape.marks" :key="i">
        <circle v-if="m.kind === 'dot'" :cx="m.x + u / 2" :cy="u / 2" :r="u / 2" />
        <rect v-else :x="m.x" y="0" :width="m.w" :height="u" :rx="u / 2" />
      </template>
    </template>
    <template v-else-if="code === 'tap'">
      <circle v-for="(d, i) in shape.dots" :key="i" :cx="d.cx" :cy="d.cy" :r="u * 0.42" />
    </template>
    <template v-else>
      <template v-for="(d, i) in shape.dots" :key="i">
        <template v-if="emboss">
          <g v-if="d.on" class="poke">
            <circle :cx="d.cx" :cy="d.cy" :r="0.9" />
            <circle :cx="d.cx" :cy="d.cy" :r="0.2" class="center" />
          </g>
        </template>
        <circle v-else-if="d.on" :cx="d.cx" :cy="d.cy" :r="d.r" />
        <circle v-else-if="showEmpty" :cx="d.cx" :cy="d.cy" :r="d.r * 0.35" class="empty" />
      </template>
    </template>
  </svg>
</template>

<style scoped>
.code-sym {
  display: block;
  overflow: visible;
}
circle,
rect {
  fill: #000;
}
.empty {
  fill: #bbb;
}
.poke circle {
  fill: none;
  stroke: #000;
  stroke-width: 0.15;
}
.poke .center {
  fill: #000;
  stroke: none;
}
</style>
