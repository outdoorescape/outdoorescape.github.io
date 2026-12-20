<script setup>
// The classic logic grid: one block of cells for every pair of categories,
// item names along the top (turned upright) and down the side. A Hebrew grid
// is drawn mirrored, with the side labels on the right. With `solution`, the
// matching cells get a ✓.
import { computed } from "vue";
import { gridBlocks, gridSize } from "./logicgrid.js";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  font: { type: Number, required: true }, // mm
  solution: { type: Boolean, default: false },
});

const g = computed(() => gridBlocks(props.plan.m));
const size = computed(() => gridSize(props.plan, props.cell, props.font));
const B = computed(() => props.plan.n * props.cell);
const X = (x) => (props.plan.rtl ? size.value.W - x : x);
const x0 = computed(() => size.value.band + size.value.labelW);
const y0 = computed(() => size.value.band + size.value.labelH);
// Rotated text sits on its baseline; glyphs reach to its left, so the
// baseline goes a little right of the line they should be centred on.
const lift = computed(() => props.font * 0.36);
// A category name shrinks to fit its block.
const nameSize = (name, room) => Math.min(props.font * 1.05, room / Math.max(1, name.length * 0.58));

// Subject of item i in category c, from the solution table.
const subjectOf = computed(() => {
  const map = new Map();
  props.plan.solution.forEach((row, s) => row.forEach((item, c) => map.set(`${c}:${item}`, s)));
  return map;
});
const ticks = computed(() => {
  if (!props.solution) return [];
  const out = [];
  for (const b of g.value.blocks) {
    for (let r = 0; r < props.plan.n; r++) {
      for (let c = 0; c < props.plan.n; c++) {
        if (subjectOf.value.get(`${b.rowCat}:${r}`) !== subjectOf.value.get(`${b.colCat}:${c}`)) continue;
        out.push({
          key: `${b.i}-${b.j}-${r}-${c}`,
          x: X(x0.value + b.j * B.value + (c + 0.5) * props.cell),
          y: y0.value + b.i * B.value + (r + 0.5) * props.cell,
        });
      }
    }
  }
  return out;
});
// Left edge (on the page) of a span that starts at x (LTR) and is w wide.
const left = (x, w) => (props.plan.rtl ? size.value.W - x - w : x);
</script>

<template>
  <svg
    class="lg-grid"
    :width="`${size.W}mm`"
    :height="`${size.H}mm`"
    :viewBox="`0 0 ${size.W} ${size.H}`"
  >
    <!-- Column headings: category names and upright item names. -->
    <g v-for="(cat, j) in g.cols" :key="'c' + j">
      <rect :x="left(x0 + j * B, B)" :y="0" :width="B" :height="size.band" class="head-band" />
      <text
        :x="X(x0 + j * B + B / 2)" :y="size.band / 2 + nameSize(plan.cats[cat].name, B) * 0.36"
        :font-size="nameSize(plan.cats[cat].name, B)" text-anchor="middle" class="cat"
      >{{ plan.cats[cat].name }}</text>
      <rect :x="left(x0 + j * B, B)" :y="size.band" :width="B" :height="size.labelH" class="head" />
      <line
        v-for="k in plan.n - 1" :key="k"
        :x1="X(x0 + j * B + k * cell)" :x2="X(x0 + j * B + k * cell)" :y1="size.band" :y2="y0"
        class="thin"
      />
      <text
        v-for="(item, k) in plan.cats[cat].items" :key="'t' + k"
        :transform="`translate(${X(x0 + j * B + (k + 0.5) * cell) + lift} ${y0 - font * 0.4}) rotate(-90)`"
        :font-size="font" text-anchor="start" class="item"
      >{{ item }}</text>
    </g>

    <!-- Row headings. -->
    <g v-for="(cat, i) in g.rows" :key="'r' + i">
      <rect :x="left(0, size.band)" :y="y0 + i * B" :width="size.band" :height="B" class="head-band" />
      <text
        :transform="`translate(${X(size.band / 2) + nameSize(plan.cats[cat].name, B) * 0.36} ${y0 + i * B + B / 2}) rotate(-90)`"
        :font-size="nameSize(plan.cats[cat].name, B)" text-anchor="middle" class="cat"
      >{{ plan.cats[cat].name }}</text>
      <rect :x="left(size.band, size.labelW)" :y="y0 + i * B" :width="size.labelW" :height="B" class="head" />
      <line
        v-for="k in plan.n - 1" :key="k"
        :x1="X(size.band)" :x2="X(x0)" :y1="y0 + i * B + k * cell" :y2="y0 + i * B + k * cell"
        class="thin"
      />
      <text
        v-for="(item, k) in plan.cats[cat].items" :key="'t' + k"
        :x="X(x0 - font * 0.45)" :y="y0 + i * B + (k + 0.5) * cell + lift"
        :font-size="font" :text-anchor="plan.rtl ? 'start' : 'end'" class="item"
      >{{ item }}</text>
    </g>

    <!-- The blocks of cells. -->
    <g v-for="b in g.blocks" :key="`b${b.i}-${b.j}`">
      <line
        v-for="k in plan.n - 1" :key="'v' + k"
        :x1="X(x0 + b.j * B + k * cell)" :x2="X(x0 + b.j * B + k * cell)" :y1="y0 + b.i * B" :y2="y0 + (b.i + 1) * B"
        class="thin"
      />
      <line
        v-for="k in plan.n - 1" :key="'h' + k"
        :x1="X(x0 + b.j * B)" :x2="X(x0 + (b.j + 1) * B)" :y1="y0 + b.i * B + k * cell" :y2="y0 + b.i * B + k * cell"
        class="thin"
      />
      <rect :x="left(x0 + b.j * B, B)" :y="y0 + b.i * B" :width="B" :height="B" class="block" />
    </g>

    <text
      v-for="tk in ticks" :key="tk.key"
      :x="tk.x" :y="tk.y + cell * 0.22" :font-size="cell * 0.65"
      text-anchor="middle" class="tick"
    >✓</text>
  </svg>
</template>

<style scoped>
.lg-grid {
  display: block;
  overflow: visible;
  direction: ltr; /* positions are mirrored for Hebrew already; keep anchors literal */
}
.head-band {
  fill: #e6e6e6;
  stroke: #000;
  stroke-width: 0.35;
}
.head {
  fill: #fff;
  stroke: #000;
  stroke-width: 0.35;
}
.thin {
  stroke: #777;
  stroke-width: 0.18;
}
.block {
  fill: none;
  stroke: #000;
  stroke-width: 0.5;
}
.cat {
  font-family: "Frank Ruhl Libre", "David", serif;
  font-weight: 700;
  fill: #000;
}
.item {
  font-family: "Frank Ruhl Libre", "David", serif;
  fill: #111;
}
.tick {
  font-family: "DejaVu Sans", Arial, sans-serif;
  fill: #1a6b2f;
  font-weight: 700;
}
</style>
