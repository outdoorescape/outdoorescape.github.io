<script setup>
// The letter grid. With `solution`, each hidden word is marked with a
// rounded band and the leftover (message) cells are shaded.
import { computed } from "vue";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  lines: { type: Boolean, default: true },
  solution: { type: Boolean, default: false },
});

const width = computed(() => props.plan.cols * props.cell);
const height = computed(() => props.plan.rows * props.cell);
const center = ([r, c]) => [(c + 0.5) * props.cell, (r + 0.5) * props.cell];
const bands = computed(() =>
  props.plan.placements.map((p) => {
    const [x1, y1] = center(p.cells[0]);
    const [x2, y2] = center(p.cells[p.cells.length - 1]);
    return { key: p.word, x1, y1, x2, y2 };
  }),
);
</script>

<template>
  <svg class="word-grid" :width="`${width}mm`" :height="`${height}mm`" :viewBox="`0 0 ${width} ${height}`">
    <template v-if="solution">
      <rect
        v-for="[r, c] in plan.freeCells"
        :key="`f${r}-${c}`"
        :x="c * cell" :y="r * cell" :width="cell" :height="cell"
        class="free"
      />
      <line
        v-for="b in bands"
        :key="b.key"
        :x1="b.x1" :y1="b.y1" :x2="b.x2" :y2="b.y2"
        :stroke-width="cell * 0.72"
        class="band"
      />
    </template>
    <template v-if="lines">
      <line v-for="i in plan.rows - 1" :key="'h' + i" x1="0" :x2="width" :y1="i * cell" :y2="i * cell" class="grid" />
      <line v-for="i in plan.cols - 1" :key="'v' + i" y1="0" :y2="height" :x1="i * cell" :x2="i * cell" class="grid" />
    </template>
    <rect x="0" y="0" :width="width" :height="height" class="edge" />
    <template v-for="(row, r) in plan.grid" :key="r">
      <text
        v-for="(ch, c) in row"
        :key="c"
        :x="(c + 0.5) * cell"
        :y="(r + 0.5) * cell + cell * 0.21"
        :font-size="cell * 0.6"
        class="ch"
      >{{ ch }}</text>
    </template>
  </svg>
</template>

<style scoped>
.word-grid {
  display: block;
  overflow: visible;
}
.grid {
  stroke: #bbb;
  stroke-width: 0.2;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.4;
}
.ch {
  font-family: "Frank Ruhl Libre", "David", serif;
  font-weight: 700;
  text-anchor: middle;
  fill: #000;
}
.free {
  fill: #ffe27a;
}
.band {
  stroke: #7fb2f5;
  stroke-opacity: 0.55;
  stroke-linecap: round;
}
</style>
