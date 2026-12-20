<script setup>
// The chessboard, drawn at true size: letters on squares, the start marked,
// and for the answer key the path with its steps.
import { computed } from "vue";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  labels: { type: Boolean, default: false },
  star: { type: Boolean, default: true },
  piece: { type: Boolean, default: false }, // a knight on the start square instead of the star
  solution: { type: Boolean, default: false },
});

const edge = computed(() => (props.labels ? props.cell * 0.55 : 0));
const size = computed(() => props.plan.n * props.cell + 2 * edge.value);
const at = (i) => ({ x: edge.value + (i % props.plan.n) * props.cell, y: edge.value + Math.floor(i / props.plan.n) * props.cell });
const squares = computed(() =>
  props.plan.cells.map((c, i) => ({ ...c, i, ...at(i), dark: (Math.floor(i / props.plan.n) + (i % props.plan.n)) % 2 === 1 })),
);
const line = computed(() => props.plan.path.map((sq) => {
  const p = at(sq);
  return `${(p.x + props.cell / 2).toFixed(2)},${(p.y + props.cell / 2).toFixed(2)}`;
}).join(" "));
const files = computed(() => [..."abcdefghij"].slice(0, props.plan.n));
</script>

<template>
  <svg :viewBox="`0 0 ${size} ${size}`" :style="{ width: `${size}mm`, height: `${size}mm` }" class="board" dir="ltr">
    <g v-for="sq in squares" :key="sq.i">
      <rect :x="sq.x" :y="sq.y" :width="cell" :height="cell" :fill="sq.dark ? '#d9d9d9' : '#fff'" />
      <rect
        v-if="solution && sq.step"
        :x="sq.x" :y="sq.y" :width="cell" :height="cell" fill="#ffe066" :opacity="sq.dark ? 0.85 : 0.7"
      />
      <text
        v-if="sq.letter"
        :x="sq.x + cell / 2" :y="sq.y + cell / 2" :font-size="cell * 0.52"
        text-anchor="middle" dominant-baseline="central" class="letter"
      >{{ sq.letter }}</text>
      <text
        v-if="solution && sq.step"
        :x="sq.x + cell * 0.1" :y="sq.y + cell * 0.1" :font-size="cell * 0.2"
        dominant-baseline="hanging" class="step"
      >{{ sq.step }}</text>
    </g>
    <polyline v-if="solution" :points="line" fill="none" stroke="#1d4ed8" :stroke-width="cell * 0.035" stroke-opacity="0.65" />
    <g v-if="star">
      <rect
        :x="at(plan.start).x + cell * 0.04" :y="at(plan.start).y + cell * 0.04" :width="cell * 0.92" :height="cell * 0.92"
        fill="none" stroke="#000" :stroke-width="cell * 0.06"
      />
      <text
        :x="at(plan.start).x + cell * 0.9" :y="at(plan.start).y + cell * 0.08" :font-size="cell * (piece ? 0.36 : 0.26)" :class="{ piece }"
        text-anchor="end" dominant-baseline="hanging"
      >{{ piece ? "♞" : "★" }}</text>
    </g>
    <rect :x="edge" :y="edge" :width="plan.n * cell" :height="plan.n * cell" fill="none" stroke="#000" :stroke-width="cell * 0.03" />
    <g v-if="labels" class="labels" :font-size="cell * 0.3">
      <text
        v-for="(f, c) in files" :key="`f${c}`"
        :x="edge + c * cell + cell / 2" :y="size - edge / 2" text-anchor="middle" dominant-baseline="central"
      >{{ f }}</text>
      <text
        v-for="r in plan.n" :key="`r${r}`"
        :x="edge / 2" :y="edge + (r - 1) * cell + cell / 2" text-anchor="middle" dominant-baseline="central"
      >{{ plan.n - r + 1 }}</text>
    </g>
  </svg>
</template>

<style scoped>
.board {
  display: block;
  direction: ltr;
}
.letter {
  font-family: "Frank Ruhl Libre", "David", serif;
  font-weight: 700;
}
.step {
  font-family: system-ui, sans-serif;
  fill: #1d4ed8;
  font-weight: 700;
}
.labels {
  font-family: system-ui, sans-serif;
  fill: #333;
}
.piece {
  font-family: "DejaVu Sans", "Segoe UI Symbol", "Noto Sans Symbols 2", serif;
}
</style>
