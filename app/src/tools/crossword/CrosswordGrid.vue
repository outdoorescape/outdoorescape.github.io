<script setup>
// The crossword grid: numbered cells, marked cells shaded with their place in
// the secret word, and (for the answer key) the letters. A Hebrew grid is
// drawn mirrored so that across words run right to left.
import { computed } from "vue";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  solution: { type: Boolean, default: false },
});

const x = (c) => (props.plan.rtl ? props.plan.cols - 1 - c : c) * props.cell;
const cells = computed(() =>
  props.plan.grid.flatMap((row, r) => row.map((ch, c) => (ch ? { key: `${r}-${c}`, r, c, ch } : null)).filter(Boolean)),
);
const numbers = computed(() => {
  const seen = new Map();
  for (const w of props.plan.words) seen.set(`${w.r}-${w.c}`, { r: w.r, c: w.c, n: w.number });
  return [...seen.values()];
});
const marks = computed(() => new Map(props.plan.marks.map((m) => [`${m.r}-${m.c}`, m.index])));
const small = computed(() => props.cell * 0.28);
// Numbers sit in the corner where the word starts; mark indexes in the opposite one.
const numX = (c) => (props.plan.rtl ? x(c) + props.cell - small.value * 0.35 : x(c) + small.value * 0.35);
const markX = (c) => (props.plan.rtl ? x(c) + small.value * 0.35 : x(c) + props.cell - small.value * 0.35);
</script>

<template>
  <svg
    class="cw-grid"
    :width="`${plan.cols * cell}mm`"
    :height="`${plan.rows * cell}mm`"
    :viewBox="`0 0 ${plan.cols * cell} ${plan.rows * cell}`"
  >
    <rect
      v-for="k in cells"
      :key="k.key"
      :x="x(k.c)" :y="k.r * cell" :width="cell" :height="cell"
      :class="['cell', { marked: marks.has(k.key) }]"
    />
    <text
      v-for="n in numbers"
      :key="'n' + n.n"
      :x="numX(n.c)" :y="n.r * cell + small * 1.05" :font-size="small"
      :text-anchor="plan.rtl ? 'end' : 'start'"
      class="num"
    >{{ n.n }}</text>
    <template v-for="k in cells" :key="'m' + k.key">
      <text
        v-if="marks.has(k.key)"
        :x="markX(k.c)" :y="(k.r + 1) * cell - small * 0.35" :font-size="small"
        :text-anchor="plan.rtl ? 'start' : 'end'"
        class="mark-index"
      >{{ marks.get(k.key) }}</text>
    </template>
    <template v-if="solution">
      <text
        v-for="k in cells"
        :key="'l' + k.key"
        :x="x(k.c) + cell / 2" :y="k.r * cell + cell * 0.72" :font-size="cell * 0.55"
        class="letter"
      >{{ k.ch }}</text>
    </template>
  </svg>
</template>

<style scoped>
.cw-grid {
  display: block;
  overflow: visible;
  direction: ltr; /* positions are already mirrored for Hebrew; keep text anchors literal */
}
.cell {
  fill: #fff;
  stroke: #000;
  stroke-width: 0.35;
}
.cell.marked {
  fill: #d9d9d9;
}
.num,
.mark-index {
  font-family: "Heebo", Arial, sans-serif;
  fill: #222;
}
.mark-index {
  font-weight: bold;
}
.letter {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  text-anchor: middle;
  fill: #000;
}
</style>
