<script setup>
// The map in the panel: click to add the next point of the route, drag a
// point to move it. Points are fractions of the map.
import { ref } from "vue";
import { nearestPoint, routeMarks, routePath } from "./routemap.js";

const props = defineProps({
  image: { type: String, required: true },
  aspect: { type: Number, default: 1 }, // map width / height
  points: { type: Array, required: true },
  smooth: { type: Boolean, default: false },
});
const emit = defineEmits(["update"]);

const el = ref(null);
let dragging = -1;

// Drawn on a 100-high box as wide as the map's shape.
const W = () => props.aspect * 100;
const where = (e) => {
  const r = el.value.getBoundingClientRect();
  return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
};

function down(e) {
  e.preventDefault();
  const p = where(e);
  const hit = nearestPoint(props.points, p.x, p.y, 0.035, props.aspect);
  if (hit >= 0) dragging = hit;
  else {
    emit("update", [...props.points, p]);
    dragging = props.points.length;
  }
  el.value.setPointerCapture(e.pointerId);
}
function move(e) {
  if (dragging < 0) return;
  const p = where(e);
  emit("update", props.points.map((q, i) => (i === dragging ? p : q)));
}
function up(e) {
  dragging = -1;
  if (el.value.hasPointerCapture?.(e.pointerId)) el.value.releasePointerCapture(e.pointerId);
}
</script>

<template>
  <div ref="el" class="route-editor" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <img :src="image" alt="" draggable="false" />
    <svg :viewBox="`0 0 ${W()} 100`" preserveAspectRatio="none">
      <path :d="routePath(points, W(), 100, smooth)" class="line" />
      <g v-for="m in routeMarks(points)" :key="m.n">
        <circle :cx="m.x * W()" :cy="m.y * 100" r="2.6" :class="['dot', m.kind]" />
        <text :x="m.x * W()" :y="m.y * 100 + 1.3" class="n">{{ m.kind === "end" ? "✗" : m.kind === "start" ? "▶" : m.n }}</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.route-editor {
  position: relative;
  direction: ltr;
  cursor: crosshair;
  user-select: none;
  touch-action: none;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
  line-height: 0;
}
.route-editor img {
  width: 100%;
  display: block;
  pointer-events: none;
}
.route-editor svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.line {
  fill: none;
  stroke: #d1121b;
  stroke-width: 0.8;
  stroke-dasharray: 2.5 1.5;
}
.dot {
  fill: #fff;
  stroke: #d1121b;
  stroke-width: 0.7;
  cursor: grab;
}
.dot.end {
  fill: #d1121b;
}
.dot.start {
  fill: #fde047;
}
.n {
  font: bold 3.2px "Heebo", Arial, sans-serif;
  text-anchor: middle;
  fill: #111;
  pointer-events: none;
}
.dot.end + .n {
  fill: #fff;
}
</style>
