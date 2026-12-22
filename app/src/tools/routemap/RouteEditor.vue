<script setup>
// The map in the panel: click to add the next point of the route, drag a
// point to move it. Points are fractions of the map.
// From the keyboard: the arrows move a cross, Enter adds a point there;
// Page Up / Page Down pick a point for the arrows to move, Delete removes it.
import { computed, ref } from "vue";
import { t } from "../../i18n.js";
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

// Keyboard: `sel` is the point the arrows move, or -1 for the cross.
const sel = ref(-1);
const cross = ref({ x: 0.5, y: 0.5 });
const focused = ref(false);
const said = ref("");
const pct = (p) => `${Math.round(p.x * 100)}%, ${Math.round(p.y * 100)}%`;
const at = computed(() => (sel.value >= 0 ? props.points[sel.value] : cross.value));
const clamp = (v) => Math.min(1, Math.max(0, v));
function key(e) {
  const n = props.points.length;
  const d = e.shiftKey ? 0.05 : 0.01;
  const arrows = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
  if (arrows[e.key]) {
    const [dx, dy] = arrows[e.key];
    const p = { x: clamp(at.value.x + dx), y: clamp(at.value.y + dy) };
    if (sel.value >= 0) emit("update", props.points.map((q, i) => (i === sel.value ? p : q)));
    else cross.value = p;
    said.value = pct(p);
  } else if (e.key === "Enter" || e.key === " ") {
    if (sel.value >= 0) sel.value = -1;
    else {
      emit("update", [...props.points, { ...cross.value }]);
      said.value = t("rm.keyAdded", { n: n + 1 });
      return e.preventDefault();
    }
    said.value = t("rm.keyCross", { at: pct(cross.value) });
  } else if (e.key === "PageDown" || e.key === "PageUp") {
    if (!n) return;
    const next = sel.value + (e.key === "PageDown" ? 1 : -1);
    sel.value = next >= n ? -1 : next < -1 ? n - 1 : next;
    said.value = sel.value >= 0 ? t("rm.keyPoint", { n: sel.value + 1, at: pct(props.points[sel.value]) }) : t("rm.keyCross", { at: pct(cross.value) });
  } else if (e.key === "Delete" || e.key === "Backspace") {
    if (!n) return;
    const i = sel.value >= 0 ? sel.value : n - 1;
    emit("update", props.points.filter((_, j) => j !== i));
    sel.value = -1;
    said.value = t("rm.keyRemoved", { n: i + 1 });
  } else if (e.key === "Escape" && sel.value >= 0) {
    sel.value = -1;
    said.value = t("rm.keyCross", { at: pct(cross.value) });
  } else return;
  e.preventDefault();
}

function down(e) {
  sel.value = -1;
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
  <div
    ref="el"
    class="route-editor"
    tabindex="0"
    role="application"
    :aria-label="t('rm.keys')"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
    @focus="focused = true"
    @blur="focused = false"
  >
    <img :src="image" alt="" draggable="false" />
    <svg :viewBox="`0 0 ${W()} 100`" preserveAspectRatio="none">
      <path :d="routePath(points, W(), 100, smooth)" class="line" />
      <g v-for="m in routeMarks(points)" :key="m.n">
        <circle :cx="m.x * W()" :cy="m.y * 100" r="2.6" :class="['dot', m.kind]" />
        <text :x="m.x * W()" :y="m.y * 100 + 1.3" class="n">{{ m.kind === "end" ? "✗" : m.kind === "start" ? "▶" : m.n }}</text>
      </g>
      <g v-if="focused" class="kbd">
        <circle v-if="sel >= 0" :cx="at.x * W()" :cy="at.y * 100" r="4.4" class="picked" />
        <path v-else :d="`M${at.x * W() - 4} ${at.y * 100}h8M${at.x * W()} ${at.y * 100 - 4}v8`" class="cross" />
      </g>
    </svg>
    <span class="sr-only" aria-live="polite">{{ said }}</span>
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
.route-editor:focus-visible {
  outline: 3px solid var(--focus, #1d4ed8);
  outline-offset: 2px;
}
.kbd .cross {
  stroke: #111;
  stroke-width: 0.8;
}
.kbd .picked {
  fill: none;
  stroke: #1d4ed8;
  stroke-width: 0.9;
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
