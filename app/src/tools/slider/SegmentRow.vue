<script setup>
// A row of character places drawn on a segment display.
import { computed } from "vue";
import { DISPLAYS } from "./slider.js";

const props = defineProps({
  display: { type: String, required: true },
  ink: { type: Array, default: () => [] }, // per place: segment names to print
  count: { type: Number, required: true },
  charW: { type: Number, required: true }, // mm
  pitch: { type: Number, required: true }, // mm between places
  pad: { type: Number, default: 4 }, // mm before the first and after the last place
  vpad: { type: Number, default: 4 },
  vpadBottom: { type: Number, default: null }, // defaults to vpad
  rtl: { type: Boolean, default: false },
  numbers: { type: Boolean, default: false }, // number the places along the bottom
  edge: { type: Boolean, default: true }, // draw the piece's cut line
});

const GAP = 0.09; // segments stop short of the corners
const width = computed(() => props.count * props.pitch + 2 * props.pad - (props.pitch - props.charW));
const numH = computed(() => (props.numbers ? 5 : 0));
const height = computed(() => 2 * props.charW + props.vpad + (props.vpadBottom ?? props.vpad) + numH.value);
const thick = computed(() => props.charW * 0.13);

function placeX(i) {
  const x = props.pad + i * props.pitch;
  return props.rtl ? width.value - x - props.charW : x;
}

function bar(name, i) {
  const [x1, y1, x2, y2] = DISPLAYS[props.display][name];
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const W = props.charW;
  const ox = placeX(i);
  const oy = props.vpad;
  return {
    x1: ox + (x1 + ux * GAP) * W,
    y1: oy + (y1 + uy * GAP) * W,
    x2: ox + (x2 - ux * GAP) * W,
    y2: oy + (y2 - uy * GAP) * W,
  };
}

const inked = computed(() =>
  props.ink.flatMap((segs, i) => (segs || []).map((name) => ({ key: `${i}-${name}`, ...bar(name, i) }))),
);

defineExpose({ width, height });
</script>

<template>
  <svg class="seg-row" :width="`${width}mm`" :height="`${height}mm`" :viewBox="`0 0 ${width} ${height}`">
    <rect v-if="edge" x="0" y="0" :width="width" :height="height" class="edge" />
    <line
      v-for="b in inked"
      :key="'i' + b.key"
      :x1="b.x1" :y1="b.y1" :x2="b.x2" :y2="b.y2"
      :stroke-width="thick"
      class="ink"
    />
    <template v-if="numbers">
      <text v-for="i in count" :key="'n' + i" :x="placeX(i - 1) + charW / 2" :y="height - 1.6" class="num">{{ i }}</text>
    </template>
  </svg>
</template>

<style scoped>
.seg-row {
  display: block;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.3;
}
.ink {
  stroke: #000;
  stroke-linecap: round;
}
.num {
  font-size: 3px;
  text-anchor: middle;
  font-family: "Heebo", Arial, sans-serif;
  fill: #444;
}
</style>
