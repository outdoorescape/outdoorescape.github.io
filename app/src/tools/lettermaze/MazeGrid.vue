<script setup>
// The maze: walls as one path, an opening with an arrow at the start (top)
// and at the finish (bottom), and a letter in some cells. With `solution`,
// the route is drawn and the message's letters are circled.
import { computed } from "vue";
import { N, S, W } from "./maze.js";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  pad: { type: Number, required: true }, // mm above and below, for the start and finish labels
  startLabel: { type: String, default: "" },
  finishLabel: { type: String, default: "" },
  solution: { type: Boolean, default: false },
});

const width = computed(() => props.plan.cols * props.cell);
const height = computed(() => props.plan.rows * props.cell + 2 * props.pad);
const pos = (i) => ({ r: Math.floor(i / props.plan.cols), c: i % props.plan.cols });
const cx = (i) => (pos(i).c + 0.5) * props.cell;
const cy = (i) => props.pad + (pos(i).r + 0.5) * props.cell;
const stroke = computed(() => Math.max(0.35, Math.min(0.9, props.cell * 0.07)));

const walls = computed(() => {
  const { rows, cols, open, start, finish } = props.plan;
  const k = props.cell;
  const y0 = props.pad;
  let d = "";
  for (let i = 0; i < rows * cols; i++) {
    const { r, c } = pos(i);
    const x = c * k;
    const y = y0 + r * k;
    if (!(open[i] & N) && !(r === 0 && i === start)) d += `M${x} ${y}h${k}`;
    if (!(open[i] & W)) d += `M${x} ${y}v${k}`;
    if (c === cols - 1) d += `M${x + k} ${y}v${k}`;
    if (r === rows - 1 && !(open[i] & S) && i !== finish) d += `M${x} ${y + k}h${k}`;
  }
  return d;
});

// Arrows: into the maze above the start, out of it below the finish.
const arrow = (x, y, s) => `M${x - s} ${y - s * 0.9}L${x + s} ${y - s * 0.9}L${x} ${y + s * 0.5}Z`;
const startArrow = computed(() => arrow(cx(props.plan.start), props.pad - props.cell * 0.35, props.cell * 0.28));
const finishArrow = computed(() =>
  arrow(cx(props.plan.finish), props.pad + props.plan.rows * props.cell + props.cell * 0.55, props.cell * 0.28),
);
const labelSize = computed(() => Math.min(props.pad * 0.5, 5));

const letters = computed(() =>
  props.plan.letters.map((ch, i) => (ch ? { i, ch, x: cx(i), y: cy(i) } : null)).filter(Boolean),
);
const route = computed(() => {
  const pts = props.plan.path.map((i) => `${cx(i)},${cy(i)}`);
  const s = props.plan.start;
  const f = props.plan.finish;
  return [`${cx(s)},${props.pad - props.cell * 0.4}`, ...pts, `${cx(f)},${height.value - props.pad + props.cell * 0.4}`].join(" ");
});
</script>

<template>
  <svg class="maze" :width="`${width}mm`" :height="`${height}mm`" :viewBox="`0 0 ${width} ${height}`">
    <template v-if="solution">
      <polyline :points="route" class="route" :stroke-width="cell * 0.42" />
      <circle
        v-for="i in plan.slots" :key="'s' + i"
        :cx="cx(i)" :cy="cy(i)" :r="cell * 0.4"
        class="slot" :stroke-width="stroke * 0.8"
      />
    </template>
    <path :d="walls" class="wall" :stroke-width="stroke" />
    <path :d="startArrow" class="arrow" />
    <path :d="finishArrow" class="arrow" />
    <text
      :x="cx(plan.start)" :y="pad - cell * 0.35 - cell * 0.3 - labelSize * 0.35"
      :font-size="labelSize" class="label"
    >{{ startLabel }}</text>
    <text
      :x="cx(plan.finish)" :y="height - pad + cell * 0.55 + cell * 0.2 + labelSize * 0.9"
      :font-size="labelSize" class="label"
    >{{ finishLabel }}</text>
    <text
      v-for="l in letters" :key="l.i"
      :x="l.x" :y="l.y + cell * 0.2" :font-size="cell * 0.56"
      class="ch"
    >{{ l.ch }}</text>
  </svg>
</template>

<style scoped>
.maze {
  display: block;
  overflow: visible;
  direction: ltr; /* coordinates are computed here; keep text anchors literal */
}
.wall {
  fill: none;
  stroke: #000;
  stroke-linecap: square;
}
.arrow {
  fill: #000;
}
.label {
  font-family: "Frank Ruhl Libre", "David", serif;
  font-weight: 700;
  text-anchor: middle;
  fill: #000;
}
.ch {
  font-family: "Frank Ruhl Libre", "David", serif;
  font-weight: 700;
  text-anchor: middle;
  fill: #000;
}
.route {
  fill: none;
  stroke: #9cc3f7;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.slot {
  fill: #ffe27a;
  stroke: #b08900;
}
</style>
