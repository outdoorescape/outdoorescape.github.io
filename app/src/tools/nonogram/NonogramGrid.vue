<script setup>
// The printed grid with its clues, at true size. Left to right whatever the
// language: clues read left to right and top to bottom.
import { computed } from "vue";

const props = defineProps({
  plan: { type: Object, required: true },
  picture: { type: Array, required: true },
  cell: { type: Number, required: true }, // mm
  showGiven: { type: Boolean, default: true },
  solution: { type: Boolean, default: false },
});

const rows = computed(() => props.plan.rows);
const cols = computed(() => props.plan.cols);
const left = computed(() => props.cell * (Math.max(1, ...props.plan.rowClues.map((c) => c.length)) * 0.72 + 0.4));
const top = computed(() => props.cell * (Math.max(1, ...props.plan.colClues.map((c) => c.length)) * 0.72 + 0.4));
const width = computed(() => left.value + cols.value * props.cell);
const height = computed(() => top.value + rows.value * props.cell);
const given = computed(() => new Set(props.showGiven ? props.plan.given.map(([r, c]) => `${r},${c}`) : []));
const fs = computed(() => props.cell * 0.52);
</script>

<template>
  <svg :viewBox="`0 0 ${width} ${height}`" :style="{ width: `${width}mm`, height: `${height}mm` }" class="nonogram">
    <!-- squares -->
    <g v-for="r in rows" :key="`r${r}`">
      <template v-for="c in cols" :key="`c${c}`">
        <rect
          :x="left + (c - 1) * cell" :y="top + (r - 1) * cell" :width="cell" :height="cell"
          :fill="(solution && picture[r - 1][c - 1]) || (given.has(`${r - 1},${c - 1}`) && picture[r - 1][c - 1]) ? '#222' : '#fff'"
          stroke="#888" :stroke-width="cell * 0.025"
        />
        <text
          v-if="given.has(`${r - 1},${c - 1}`) && !picture[r - 1][c - 1]"
          :x="left + (c - 0.5) * cell" :y="top + (r - 0.5) * cell" :font-size="cell * 0.6"
          text-anchor="middle" dominant-baseline="central" fill="#555"
        >×</text>
        <circle
          v-if="solution && given.has(`${r - 1},${c - 1}`)"
          :cx="left + (c - 0.5) * cell" :cy="top + (r - 0.5) * cell" :r="cell * 0.14" fill="#f4c430"
        />
      </template>
    </g>
    <!-- every fifth line thicker -->
    <line
      v-for="c in cols + 1" :key="`v${c}`" v-show="(c - 1) % 5 === 0 || c === cols + 1"
      :x1="left + (c - 1) * cell" :x2="left + (c - 1) * cell" :y1="top" :y2="height" stroke="#000" :stroke-width="cell * 0.06"
    />
    <line
      v-for="r in rows + 1" :key="`h${r}`" v-show="(r - 1) % 5 === 0 || r === rows + 1"
      :y1="top + (r - 1) * cell" :y2="top + (r - 1) * cell" :x1="left" :x2="width" stroke="#000" :stroke-width="cell * 0.06"
    />
    <!-- row clues, right-aligned against the grid -->
    <g class="clues" :font-size="fs">
      <template v-for="(clue, r) in plan.rowClues" :key="`rc${r}`">
        <rect v-if="r % 2 === 0" :x="0" :y="top + r * cell" :width="left - cell * 0.1" :height="cell" fill="#f1f1f1" />
        <text
          v-for="(n, i) in (clue.length ? [...clue].reverse() : [0])" :key="i"
          :x="left - cell * 0.25 - i * cell * 0.72" :y="top + (r + 0.5) * cell" text-anchor="end" dominant-baseline="central"
        >{{ n }}</text>
      </template>
      <template v-for="(clue, c) in plan.colClues" :key="`cc${c}`">
        <rect v-if="c % 2 === 0" :x="left + c * cell" :y="0" :width="cell" :height="top - cell * 0.1" fill="#f1f1f1" />
        <text
          v-for="(n, i) in (clue.length ? [...clue].reverse() : [0])" :key="i"
          :x="left + (c + 0.5) * cell" :y="top - cell * 0.3 - i * cell * 0.72" text-anchor="middle"
        >{{ n }}</text>
      </template>
    </g>
  </svg>
</template>

<style scoped>
.nonogram {
  display: block;
  direction: ltr;
}
.clues {
  font-family: system-ui, "Arial", sans-serif;
  font-weight: 600;
}
</style>
