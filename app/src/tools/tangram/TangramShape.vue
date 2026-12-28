<script setup>
// Small triangles drawn at true size: the outline to fill, a piece (for the
// legend or the cut-out sheet) or the answer (pieces coloured, each with its
// digit). The outer edge is thick, and so are the edges between pieces;
// faint lines show the grid of small triangles inside when asked.
import { computed } from "vue";
import { COLOURS, cornersOf, outlineOf } from "./pieces.js";

const props = defineProps({
  tris: { type: Array, required: true }, // [[r, c, t]]
  unit: { type: Number, required: true }, // mm, a unit square's side
  marks: { type: Array, default: () => [] }, // [{ x, y, n, big }]
  pieces: { type: Array, default: () => [] }, // [{ name, kind, digit, tris }]: coloured, with the digit
  grid: { type: Boolean, default: false },
  fill: { type: String, default: "#fff" },
  edge: { type: Number, default: 0.7 }, // mm, the outer line
  label: { type: String, default: "" }, // a piece's digit, in its middle
  plain: { type: Boolean, default: false }, // pieces white and without digits (to cut out)
});

const pad = computed(() => props.edge / 2 + 0.3);
const x0 = computed(() => Math.min(...props.tris.map(([, c]) => c)));
const y0 = computed(() => Math.min(...props.tris.map(([r]) => r)));
const width = computed(() => (Math.max(...props.tris.map(([, c]) => c)) + 1 - x0.value) * props.unit + 2 * pad.value);
const height = computed(() => (Math.max(...props.tris.map(([r]) => r)) + 1 - y0.value) * props.unit + 2 * pad.value);
const X = (x) => +(pad.value + (x - x0.value) * props.unit).toFixed(3);
const Y = (y) => +(pad.value + (y - y0.value) * props.unit).toFixed(3);
const path = (tris) =>
  outlineOf(tris)
    .map((loop) => "M" + loop.map(([x, y]) => `${X(x)} ${Y(y)}`).join("L") + "Z")
    .join("");

const outline = computed(() => path(props.tris));
// The grid: each small triangle's sides, once each.
const gridPath = computed(() => {
  if (!props.grid) return "";
  const seen = new Set();
  let d = "";
  for (const tr of props.tris) {
    const k = cornersOf(tr);
    for (let i = 0; i < 3; i++) {
      const a = k[i];
      const b = k[(i + 1) % 3];
      const id = [a.join(), b.join()].sort().join("|");
      if (seen.has(id)) continue;
      seen.add(id);
      d += `M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}`;
    }
  }
  return d;
});
const shapes = computed(() =>
  props.pieces.map((p) => {
    const mx = p.tris.reduce((a, [, c, t]) => a + c + [0.5, 0.75, 0.5, 0.25][t], 0) / p.tris.length;
    const my = p.tris.reduce((a, [r, , t]) => a + r + [0.25, 0.5, 0.75, 0.5][t], 0) / p.tris.length;
    // The digit in the middle, unless a mark is there: then away from the
    // marks, halfway between the middle and one of the piece's small
    // triangles (inside, as every piece is convex).
    const far = ([x, y]) => Math.min(1, ...props.marks.map((m) => Math.hypot(m.x - x, m.y - y)));
    let [cx, cy] = [mx, my];
    const moved = far([mx, my]) < 0.6;
    if (moved) {
      const spots = p.tris.map(([r, c, t]) => [(mx + c + [0.5, 0.75, 0.5, 0.25][t]) / 2, (my + r + [0.25, 0.5, 0.75, 0.5][t]) / 2]);
      [cx, cy] = spots.sort((a, b) => far(b) - far(a))[0];
    }
    return { name: p.name, d: path(p.tris), colour: props.plain ? "#fff" : COLOURS[p.kind] || "#eee", digit: props.plain ? "" : p.digit, cx, cy, small: p.kind === "S" || moved };
  }),
);
const middle = computed(() => {
  const n = props.tris.length;
  return {
    x: props.tris.reduce((a, [, c, t]) => a + c + [0.5, 0.75, 0.5, 0.25][t], 0) / n,
    y: props.tris.reduce((a, [r, , t]) => a + r + [0.25, 0.5, 0.75, 0.5][t], 0) / n,
  };
});
</script>

<template>
  <svg :viewBox="`0 0 ${width} ${height}`" :style="{ width: `${width}mm`, height: `${height}mm` }" class="tangram">
    <path :d="outline" :fill="fill" />
    <path v-if="gridPath" :d="gridPath" fill="none" stroke="#9a9a9a" :stroke-width="Math.min(0.25, edge / 3)" stroke-dasharray="0.8 0.8" />
    <path v-for="p in shapes" :key="p.name" :d="p.d" :fill="p.colour" stroke="#000" :stroke-width="edge * 0.75" stroke-linejoin="round" />
    <text
      v-for="p in shapes" :key="`d${p.name}`"
      :x="X(p.cx)" :y="Y(p.cy)" :font-size="unit * (p.small ? 0.32 : 0.45)"
      text-anchor="middle" dominant-baseline="central" fill="#444" font-weight="700"
    >{{ p.digit }}</text>
    <path :d="outline" fill="none" stroke="#000" :stroke-width="edge" stroke-linejoin="round" />
    <text
      v-if="label" :x="X(middle.x)" :y="Y(middle.y)" :font-size="unit * 0.5"
      text-anchor="middle" dominant-baseline="central" font-weight="700"
    >{{ label }}</text>
    <g v-for="m in marks" :key="`m${m.n}`">
      <circle :cx="X(m.x)" :cy="Y(m.y)" :r="unit * (m.big ? 0.3 : 0.16)" fill="#fff" stroke="#000" :stroke-width="Math.max(0.3, unit * 0.022)" />
      <text :x="X(m.x)" :y="Y(m.y)" :font-size="unit * (m.big ? 0.36 : 0.2)" text-anchor="middle" dominant-baseline="central" font-weight="700">{{ m.n }}</text>
    </g>
  </svg>
</template>

<style scoped>
.tangram {
  display: block;
  font-family: "Heebo", Arial, sans-serif;
}
</style>
