<script setup>
// A set of squares drawn at true size: the outline to fill, a piece (for the
// legend or the cut-out sheet) or the answer (pieces coloured, each with its
// letter). The outer edge is thick; with pieces, so are the edges between
// them; faint lines show the squares inside when asked.
import { computed } from "vue";

const props = defineProps({
  cells: { type: Array, required: true }, // [[r, c]]
  cell: { type: Number, required: true }, // mm
  marks: { type: Array, default: () => [] }, // [{ r, c, n }]
  pieces: { type: Array, default: () => [] }, // [{ name, cells }]: colour and letter each
  grid: { type: Boolean, default: true },
  fill: { type: String, default: "#fff" },
  edge: { type: Number, default: 0.7 }, // mm, the outer line
});

// Light colours that tell neighbours apart in print, by piece letter.
const COLOURS = { F: "#f6d6c8", I: "#d7e8f5", L: "#e2f0cf", N: "#f8e6b8", P: "#e6dcf2", T: "#cfeee8", U: "#f5d3df", V: "#e9e4cf", W: "#d4e2f8", X: "#fbe0c4", Y: "#dcefe0", Z: "#ecd8cc" };

const k = (r, c) => `${r},${c}`;
const set = computed(() => new Set(props.cells.map(([r, c]) => k(r, c))));
const owner = computed(() => {
  const m = new Map();
  for (const p of props.pieces) for (const [r, c] of p.cells) m.set(k(r, c), p.name);
  return m;
});
const rows = computed(() => Math.max(...props.cells.map(([r]) => r)) + 1);
const cols = computed(() => Math.max(...props.cells.map(([, c]) => c)) + 1);
const pad = computed(() => props.edge / 2 + 0.2);
const width = computed(() => cols.value * props.cell + 2 * pad.value);
const height = computed(() => rows.value * props.cell + 2 * pad.value);

// Each side of each square: thick on the outline and between pieces, else thin.
const lines = computed(() => {
  const thick = [];
  const thin = [];
  const s = props.cell;
  const o = pad.value;
  for (const [r, c] of props.cells) {
    const mine = owner.value.get(k(r, c));
    const sides = [
      [r - 1, c, [c, r, c + 1, r]],
      [r + 1, c, [c, r + 1, c + 1, r + 1]],
      [r, c - 1, [c, r, c, r + 1]],
      [r, c + 1, [c + 1, r, c + 1, r + 1]],
    ];
    for (const [nr, nc, [x1, y1, x2, y2]] of sides) {
      const seg = { x1: o + x1 * s, y1: o + y1 * s, x2: o + x2 * s, y2: o + y2 * s };
      const there = set.value.has(k(nr, nc));
      if (!there) thick.push(seg);
      // Inner sides once each: from the square above or to the left.
      else if (nr > r || nc > c) {
        if (props.pieces.length && owner.value.get(k(nr, nc)) !== mine) thick.push({ ...seg, inner: true });
        else if (props.grid) thin.push(seg);
      }
    }
  }
  return { thick, thin };
});
// A piece's letter on its square nearest the middle of the piece.
const letters = computed(() =>
  props.pieces.map((p) => {
    const mr = p.cells.reduce((a, [r]) => a + r, 0) / p.cells.length;
    const mc = p.cells.reduce((a, [, c]) => a + c, 0) / p.cells.length;
    // Not under a mark, if the piece has a square free of one.
    const marked = new Set(props.marks.map((m) => k(m.r, m.c)));
    const free = p.cells.filter(([r, c]) => !marked.has(k(r, c)));
    const [r, c] = (free.length ? free : p.cells).slice().sort((a, b) => Math.hypot(a[0] - mr, a[1] - mc) - Math.hypot(b[0] - mr, b[1] - mc))[0];
    return { name: p.name, r, c };
  }),
);
</script>

<template>
  <svg :viewBox="`0 0 ${width} ${height}`" :style="{ width: `${width}mm`, height: `${height}mm` }" class="pento">
    <rect
      v-for="([r, c], i) in cells" :key="`s${i}`"
      :x="pad + c * cell - 0.02" :y="pad + r * cell - 0.02" :width="cell + 0.04" :height="cell + 0.04"
      :fill="owner.get(`${r},${c}`) ? COLOURS[owner.get(`${r},${c}`)] : fill"
    />
    <line v-for="(l, i) in lines.thin" :key="`t${i}`" v-bind="l" stroke="#9a9a9a" :stroke-width="Math.min(0.25, edge / 3)" stroke-dasharray="0.8 0.8" />
    <line v-for="(l, i) in lines.thick" :key="`k${i}`" :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" stroke="#000" :stroke-width="l.inner ? edge * 0.75 : edge" stroke-linecap="square" />
    <text
      v-for="p in letters" :key="p.name"
      :x="pad + (p.c + 0.5) * cell" :y="pad + (p.r + 0.5) * cell" :font-size="cell * 0.42"
      text-anchor="middle" dominant-baseline="central" fill="#555" font-weight="700"
    >{{ p.name }}</text>
    <g v-for="m in marks" :key="`m${m.n}`">
      <circle :cx="pad + (m.c + 0.5) * cell" :cy="pad + (m.r + 0.5) * cell" :r="cell * 0.3" fill="#fff" stroke="#000" :stroke-width="Math.max(0.3, cell * 0.025)" />
      <text :x="pad + (m.c + 0.5) * cell" :y="pad + (m.r + 0.5) * cell" :font-size="cell * 0.36" text-anchor="middle" dominant-baseline="central" font-weight="700">{{ m.n }}</text>
    </g>
  </svg>
</template>

<style scoped>
.pento {
  display: block;
  font-family: "Heebo", Arial, sans-serif;
}
</style>
