<script setup>
// The sudoku grid: givens in bold, the code squares shaded (or with a shaded
// circle) and labelled A, B, C… in a corner. With `solution`, every digit is
// filled in and the code squares are highlighted.
import { computed } from "vue";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  solution: { type: Boolean, default: false },
  markStyle: { type: String, default: "square" }, // square | circle
  rtl: { type: Boolean, default: false }, // labels in the top-right corner
});

const n = computed(() => props.plan.size);
const W = computed(() => n.value * props.cell);
const marks = computed(() => new Map(props.plan.marks.map((m) => [m.cell, m.label])));
const cells = computed(() =>
  props.plan.solution.map((digit, i) => ({
    i,
    x: (i % n.value) * props.cell,
    y: Math.floor(i / n.value) * props.cell,
    given: props.plan.puzzle[i],
    digit,
    label: marks.value.get(i),
  })),
);
const shown = computed(() => cells.value.filter((k) => k.given || props.solution));
const marked = computed(() => cells.value.filter((k) => k.label));
const small = computed(() => props.cell * 0.27);
</script>

<template>
  <svg class="sd-grid" :width="`${W}mm`" :height="`${W}mm`" :viewBox="`0 0 ${W} ${W}`">
    <template v-for="k in marked" :key="'m' + k.i">
      <rect
        v-if="markStyle === 'square' || solution"
        :x="k.x" :y="k.y" :width="cell" :height="cell"
        :class="solution ? 'hit' : 'shade'"
      />
      <circle
        v-if="markStyle === 'circle'"
        :cx="k.x + cell / 2" :cy="k.y + cell / 2" :r="cell * 0.38"
        class="ring"
      />
    </template>
    <line v-for="i in n - 1" :key="'h' + i" x1="0" :x2="W" :y1="i * cell" :y2="i * cell" :class="i % plan.box[0] ? 'thin' : 'thick'" />
    <line v-for="i in n - 1" :key="'v' + i" y1="0" :y2="W" :x1="i * cell" :x2="i * cell" :class="i % plan.box[1] ? 'thin' : 'thick'" />
    <rect x="0" y="0" :width="W" :height="W" class="edge" />
    <text
      v-for="k in shown" :key="'d' + k.i"
      :x="k.x + cell / 2" :y="k.y + cell * 0.7" :font-size="cell * 0.58"
      :class="k.given ? 'given' : 'filled'"
    >{{ k.digit }}</text>
    <text
      v-for="k in marked" :key="'l' + k.i"
      :x="rtl ? k.x + cell - small * 0.4 : k.x + small * 0.4" :y="k.y + small * 1.05" :font-size="small"
      :text-anchor="rtl ? 'end' : 'start'"
      class="label"
    >{{ k.label }}</text>
  </svg>
</template>

<style scoped>
.sd-grid {
  display: block;
  overflow: visible;
  direction: ltr; /* coordinates are computed here; keep text anchors literal */
}
.thin {
  stroke: #666;
  stroke-width: 0.2;
}
.thick {
  stroke: #000;
  stroke-width: 0.6;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.8;
}
.shade {
  fill: #dcdcdc;
}
.hit {
  fill: #ffe27a;
}
.ring {
  fill: #e4e4e4;
  stroke: #555;
  stroke-width: 0.25;
}
.given,
.filled {
  font-family: "Heebo", Arial, sans-serif;
  text-anchor: middle;
}
.given {
  font-weight: 700;
  fill: #000;
}
.filled {
  fill: #1f5fbf;
}
.label {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #000;
}
</style>
