<script setup>
// A row of characters in the regular font, showing only their top halves,
// only their bottom halves, or whole. Used for the window slider: the sleeve
// shows tops above one long window, the strip carries the bottoms.
import { computed } from "vue";
import { halfGeometry } from "./halves.js";

const props = defineProps({
  chars: { type: Array, required: true },
  fontMm: { type: Number, required: true },
  pad: { type: Number, default: 5 },
  rtl: { type: Boolean, default: false },
  part: { type: String, default: "both" }, // top | bottom | both
  window: { type: Boolean, default: false }, // draw the window to cut out below the tops
  windowCount: { type: Number, default: 0 }, // places the window spans
  numbers: { type: Boolean, default: false },
  shift: { type: Number, default: 0 }, // move the content up (mm), e.g. to centre a strip in its channel
  height: { type: Number, default: 0 }, // 0: the panel's natural height
  edge: { type: Boolean, default: true },
});

const g = computed(() => halfGeometry(props.fontMm));
const width = computed(() => props.chars.length * g.value.pitch + 2 * props.pad);
const h = computed(() => props.height || g.value.panelH);
const clipId = `half-${Math.random().toString(36).slice(2, 8)}`;

const centerX = (i) => {
  const x = props.pad + (i + 0.5) * g.value.pitch;
  return props.rtl ? width.value - x : x;
};
// The bottom half starts a little above the cut, hidden behind the sleeve,
// so a strip sitting slightly high or low still fills the window.
const clip = computed(() => {
  const y = g.value.cutY - props.shift;
  if (props.part === "top") return { y: 0, height: y };
  if (props.part === "bottom") return { y: y - 1.2, height: h.value };
  return null;
});
const win = computed(() => {
  const span = props.windowCount || props.chars.length;
  const x0 = props.pad - 1;
  const w = span * g.value.pitch + 2;
  return {
    x: props.rtl ? width.value - x0 - w : x0,
    y: g.value.cutY,
    width: w,
    height: g.value.windowBottom - g.value.cutY,
  };
});
</script>

<template>
  <svg class="half-row" :width="`${width}mm`" :height="`${h}mm`" :viewBox="`0 0 ${width} ${h}`">
    <defs v-if="clip">
      <clipPath :id="clipId"><rect x="0" :y="clip.y" :width="width" :height="clip.height" /></clipPath>
    </defs>
    <rect v-if="edge" x="0" y="0" :width="width" :height="h" class="edge" />
    <g :clip-path="clip ? `url(#${clipId})` : undefined">
      <text
        v-for="(c, i) in chars"
        :key="i"
        :x="centerX(i)"
        :y="g.baseline - shift"
        :font-size="fontMm"
        text-anchor="middle"
        class="ch"
      >{{ c }}</text>
    </g>
    <rect v-if="window" v-bind="win" class="window" />
    <template v-if="numbers">
      <text v-for="(_, i) in chars" :key="'n' + i" :x="centerX(i)" :y="h - 1.5" class="num">{{ i + 1 }}</text>
    </template>
  </svg>
</template>

<style scoped>
.half-row {
  display: block;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.3;
}
.ch {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #000;
}
.window {
  fill: #fff;
  stroke: #000;
  stroke-width: 0.35;
  stroke-dasharray: 1.5 0.8;
}
.num {
  font-size: 3px;
  text-anchor: middle;
  font-family: "Heebo", Arial, sans-serif;
  fill: #444;
}
</style>
