<script setup>
// The map with the route on it: the line, a ring at the start, numbered
// stops, a ✗ at the end and, if wanted, a north arrow and the cut lines of
// the pieces. Lengths in mm; `scale` draws it smaller (for the answer key).
import { computed } from "vue";
import { routeMarks, routePath } from "./routemap.js";

const props = defineProps({
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  image: { type: String, default: "" },
  points: { type: Array, default: () => [] },
  lineStyle: { type: String, default: "dashed" }, // dashed | dotted | solid
  color: { type: String, default: "#d1121b" },
  smooth: { type: Boolean, default: false },
  numbers: { type: Boolean, default: true },
  startLabel: { type: String, default: "" },
  north: { type: Boolean, default: false },
  northAngle: { type: Number, default: 0 }, // degrees clockwise from up
  northLetter: { type: String, default: "N" },
  cuts: { type: String, default: "" }, // SVG path of the inner cuts
  pieces: { type: Array, default: () => [] }, // with labels, to number them
  scale: { type: Number, default: 1 },
});

// Marks scale with the map, within sensible sizes on paper.
const u = computed(() => Math.min(6, Math.max(3, Math.min(props.width, props.height) / 32)));
const d = computed(() => routePath(props.points, props.width, props.height, props.smooth));
const marks = computed(() =>
  routeMarks(props.points).map((m) => ({ ...m, cx: m.x * props.width, cy: m.y * props.height })),
);
const dash = computed(() => {
  const w = u.value * 0.32;
  if (props.lineStyle === "dotted") return `0 ${w * 2.2}`;
  if (props.lineStyle === "dashed") return `${w * 4} ${w * 2.5}`;
  return undefined;
});
const lineW = computed(() => u.value * 0.32);
const labelR = computed(() => Math.min(...props.pieces.map((p) => Math.min(p.w, p.h)), 60) * 0.09);
// The start's label sits on the side of the ring with more room.
const startSide = computed(() => {
  const s = marks.value.find((m) => m.kind === "start");
  return s && s.x > 0.75 ? -1 : 1;
});
</script>

<template>
  <svg
    class="route-art"
    :width="`${width * scale}mm`"
    :height="`${height * scale}mm`"
    :viewBox="`0 0 ${width} ${height}`"
    style="direction: ltr"
  >
    <image v-if="image" :href="image" x="0" y="0" :width="width" :height="height" preserveAspectRatio="none" />

    <template v-if="d">
      <path :d="d" class="halo" :stroke-width="lineW * 2.6" />
      <path
        :d="d" class="route" :stroke="color" :stroke-width="lineW" :stroke-dasharray="dash"
        :stroke-linecap="lineStyle === 'dotted' ? 'round' : 'butt'"
      />
    </template>

    <g v-for="m in marks" :key="m.n" class="mark">
      <template v-if="m.kind === 'start'">
        <circle :cx="m.cx" :cy="m.cy" :r="u * 0.95" class="ring-halo" :stroke-width="u * 0.5" />
        <circle :cx="m.cx" :cy="m.cy" :r="u * 0.95" class="ring" :stroke="color" :stroke-width="u * 0.3" />
        <circle :cx="m.cx" :cy="m.cy" :r="u * 0.35" :fill="color" />
        <text
          v-if="startLabel" class="start-label" :x="m.cx + startSide * u * 1.5" :y="m.cy + u * 0.4"
          :font-size="u * 1.1" :stroke-width="u * 0.35" :text-anchor="startSide > 0 ? 'start' : 'end'"
        >{{ startLabel }}</text>
      </template>
      <template v-else-if="m.kind === 'stop' && numbers">
        <circle :cx="m.cx" :cy="m.cy" :r="u * 0.8" class="stop" :stroke="color" :stroke-width="u * 0.18" />
        <text class="num" :x="m.cx" :y="m.cy + u * 0.38" :font-size="u * 1.05">{{ m.n }}</text>
      </template>
      <template v-else-if="m.kind === 'end'">
        <g :transform="`translate(${m.cx},${m.cy})`">
          <path :d="`M${-u},${-u} L${u},${u} M${u},${-u} L${-u},${u}`" class="x-halo" :stroke-width="u * 0.75" />
          <path :d="`M${-u},${-u} L${u},${u} M${u},${-u} L${-u},${u}`" :stroke="color" :stroke-width="u * 0.42" class="x" />
        </g>
      </template>
    </g>

    <g v-if="north" class="north" :transform="`translate(${width - u * 4},${u * 4})`">
      <circle :r="u * 3.1" class="north-disc" :stroke-width="u * 0.12" />
      <g :transform="`scale(${u}) rotate(${northAngle})`">
        <path d="M0,-1.15 L0.7,1.5 L0,1.05 L-0.7,1.5 Z" class="north-arrow" />
      </g>
      <text
        :x="Math.sin((northAngle * Math.PI) / 180) * u * 2.1"
        :y="-Math.cos((northAngle * Math.PI) / 180) * u * 2.1 + u * 0.42"
        :font-size="u * 1.2" class="north-letter"
      >{{ northLetter }}</text>
    </g>

    <g v-if="cuts" class="cuts">
      <rect x="0" y="0" :width="width" :height="height" />
      <path :d="cuts" />
    </g>
    <g v-for="p in pieces" :key="p.label" class="piece-label">
      <circle :cx="p.x + labelR * 1.8" :cy="p.y + labelR * 1.8" :r="labelR" :stroke-width="labelR * 0.12" />
      <text :x="p.x + labelR * 1.8" :y="p.y + labelR * 2.2" :font-size="labelR * 1.15">{{ p.label }}</text>
    </g>
  </svg>
</template>

<style scoped>
.route-art {
  display: block;
  overflow: visible;
}
.halo {
  fill: none;
  stroke: #fff;
  stroke-opacity: 0.75;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.route {
  fill: none;
  stroke-linejoin: round;
}
.ring,
.ring-halo {
  fill: none;
}
.ring-halo,
.x-halo {
  stroke: #fff;
  fill: none;
  stroke-linecap: round;
}
.x {
  fill: none;
  stroke-linecap: round;
}
.stop {
  fill: #fff;
}
.num,
.piece-label text {
  font-family: Arial, sans-serif;
  font-weight: bold;
  text-anchor: middle;
  fill: #111;
}
.start-label,
.north-letter {
  font-family: "Frank Ruhl Libre", "David", Arial, sans-serif;
  font-weight: bold;
  fill: #111;
  stroke: #fff;
  paint-order: stroke;
  stroke-linejoin: round;
}
.north-letter {
  text-anchor: middle;
  stroke: none;
}
.north-disc {
  fill: #fff;
  fill-opacity: 0.85;
  stroke: #111;
}
.north-arrow {
  fill: #111;
}
.cuts {
  fill: none;
  stroke: #000;
  stroke-width: 0.35;
  stroke-linejoin: round;
}
.piece-label circle {
  fill: #fff;
  stroke: #666;
}
</style>
