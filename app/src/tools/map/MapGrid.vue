<script setup>
// The map: a grid with column labels along the top and row numbers down the
// side, letters in the cells, over an optional picture. Columns run right
// to left for Hebrew. With `solution`, the message's cells are highlighted
// and numbered in reading order.
import { computed } from "vue";

const props = defineProps({
  plan: { type: Object, required: true },
  width: { type: Number, required: true }, // grid area, mm (without labels)
  height: { type: Number, required: true },
  label: { type: Number, default: 7 }, // band for the labels, mm
  image: { type: String, default: "" },
  gridLines: { type: Boolean, default: true },
  solution: { type: Boolean, default: false },
});

const cw = computed(() => props.width / props.plan.cols);
const ch = computed(() => props.height / props.plan.rows);
const font = computed(() => Math.min(cw.value, ch.value) * 0.55);
const labelFont = computed(() => Math.min(props.label * 0.55, Math.min(cw.value, ch.value) * 0.6));
// Grid origin inside the svg: labels on top, and on the reading side.
const ox = computed(() => (props.plan.rtl ? 0 : props.label));
const oy = computed(() => props.label);
const colX = (c) => ox.value + ((props.plan.rtl ? props.plan.cols - 1 - c : c) + 0.5) * cw.value;
const rowY = (r) => oy.value + (r + 0.5) * ch.value;

const letters = computed(() =>
  props.plan.grid.flatMap((row, r) => row.map((char, c) => (char ? { key: `${r}-${c}`, char, x: colX(c), y: rowY(r) } : null)).filter(Boolean)),
);
// Solution: each message cell once, with the reading positions that point to it.
const marked = computed(() => {
  const byCell = new Map();
  let n = 0;
  for (const word of props.plan.clues) {
    for (const l of word) {
      n++;
      const key = `${l.r}-${l.c}`;
      if (!byCell.has(key)) byCell.set(key, { key, x: colX(l.c), y: rowY(l.r), order: [] });
      byCell.get(key).order.push(n);
    }
  }
  return [...byCell.values()];
});
</script>

<template>
  <svg
    class="map-grid"
    :width="`${width + label}mm`"
    :height="`${height + label}mm`"
    :viewBox="`0 0 ${width + label} ${height + label}`"
  >
    <image v-if="image" :href="image" :x="ox" :y="oy" :width="width" :height="height" preserveAspectRatio="xMidYMid slice" />

    <template v-if="solution">
      <rect
        v-for="m in marked"
        :key="'m' + m.key"
        :x="m.x - cw / 2" :y="m.y - ch / 2" :width="cw" :height="ch"
        class="hit"
      />
    </template>

    <g v-if="gridLines" :class="['lines', { over: image }]">
      <line v-for="i in plan.cols - 1" :key="'v' + i" :x1="ox + i * cw" :x2="ox + i * cw" :y1="oy" :y2="oy + height" />
      <line v-for="i in plan.rows - 1" :key="'h' + i" :x1="ox" :x2="ox + width" :y1="oy + i * ch" :y2="oy + i * ch" />
    </g>
    <rect :x="ox" :y="oy" :width="width" :height="height" class="edge" />

    <text
      v-for="(l, c) in plan.labels"
      :key="'c' + c"
      :x="colX(c)" :y="label * 0.68" :font-size="labelFont"
      class="label"
    >{{ l }}</text>
    <text
      v-for="r in plan.rows"
      :key="'r' + r"
      :x="plan.rtl ? width + label / 2 : label / 2" :y="rowY(r - 1) + labelFont * 0.35" :font-size="labelFont"
      class="label"
    >{{ r }}</text>

    <text
      v-for="l in letters"
      :key="l.key"
      :x="l.x" :y="l.y + font * 0.36" :font-size="font"
      :stroke-width="image ? font * 0.08 : undefined"
      :class="['ch', { halo: image }]"
    >{{ l.char }}</text>

    <template v-if="solution">
      <text
        v-for="m in marked"
        :key="'o' + m.key"
        :x="m.x - cw / 2 + 0.8" :y="m.y - ch / 2 + font * 0.42"
        :font-size="font * 0.36"
        class="order"
      >{{ m.order.join(",") }}</text>
    </template>
  </svg>
</template>

<style scoped>
.map-grid {
  display: block;
  overflow: visible;
}
.lines line {
  stroke: #999;
  stroke-width: 0.2;
}
.lines.over line {
  stroke: #000;
  stroke-opacity: 0.45;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.4;
}
.label {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: bold;
  text-anchor: middle;
  fill: #333;
}
.ch {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  text-anchor: middle;
  fill: #000;
}
.ch.halo {
  stroke: #fff;
  stroke-linejoin: round;
  paint-order: stroke;
}
.hit {
  fill: #ffe27a;
  fill-opacity: 0.85;
}
.order {
  font-family: "Heebo", Arial, sans-serif;
  fill: #b04a1a;
  font-weight: bold;
}
</style>
