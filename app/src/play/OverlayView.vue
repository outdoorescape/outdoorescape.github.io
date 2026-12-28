<script setup>
// Two transparencies on the phone: two sheets of even noise, the second
// lying off to the side. Drag it onto the first; where they line up exactly,
// the message shows. The sheets are made here, fresh on each phone, from
// the message's picture.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { makeShares, stack } from "../tools/overlay/overlay.js";
import { unpackBits } from "./phonePuzzles.js";

const props = defineProps({
  overlay: { type: Object, required: true }, // { m: the message's picture, packed }
  words: { type: Object, required: true },
});

const bitmap = unpackBits(props.overlay.m) || [[false]];
const shares = makeShares(bitmap, 1 + Math.floor(Math.random() * 1e6));
const both = stack(shares.a, shares.b);
const cols = shares.a[0].length;
const rows = shares.a.length;

const area = ref(null);
const width = ref(340);
// The sheets take most of the width, leaving room to slide the second one.
const cell = computed(() => Math.max(2, Math.floor((width.value * 0.82) / cols)));
const sheetW = computed(() => cols * cell.value);
const sheetH = computed(() => rows * cell.value);
const left = computed(() => Math.round((width.value - sheetW.value) / 2));
const lined = ref(false);
// Room below for the second sheet, which starts lying a little off the first.
const areaH = computed(() => (lined.value ? sheetH.value + 4 : Math.round(sheetH.value * 1.3)));

// Where the moving sheet is, relative to the fixed one (in pixels).
const at = ref({ x: 0, y: 0 });
function placeAside() {
  const side = Math.random() < 0.5 ? -1 : 1;
  at.value = {
    x: Math.round(side * sheetW.value * (0.12 + Math.random() * 0.1)),
    y: Math.round(sheetH.value * (0.18 + Math.random() * 0.1)),
  };
  lined.value = false;
}

const a = ref(null);
const b = ref(null);
function paint(canvas, sheet) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const c = cell.value;
  canvas.width = Math.round(sheetW.value * dpr);
  canvas.height = Math.round(sheetH.value * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, sheetW.value, sheetH.value);
  ctx.fillStyle = "#111";
  sheet.forEach((row, y) => row.forEach((v, x) => v && ctx.fillRect(x * c, y * c, c, c)));
}
// Lined up, the fixed sheet shows the two as one (and the film steps aside),
// so the softening below works on what the eye sees.
function paintBoth() {
  paint(a.value, lined.value ? both : shares.a);
  paint(b.value, shares.b);
}
watch(lined, paintBoth);

let observer;
onMounted(async () => {
  observer = new ResizeObserver(([e]) => (width.value = Math.round(e.contentRect.width) || 340));
  observer.observe(area.value);
  width.value = area.value.clientWidth || 340;
  await nextTick();
  placeAside();
  paintBoth();
});
onBeforeUnmount(() => observer?.disconnect());
watch(cell, async (c, old) => {
  // A new size: keep the moving sheet where it was, in cells.
  at.value = { x: Math.round((at.value.x / old) * c), y: Math.round((at.value.y / old) * c) };
  await nextTick();
  paintBoth();
});

// Close enough: it clicks into place.
function settle() {
  const near = Math.abs(at.value.x) <= cell.value * 1.5 && Math.abs(at.value.y) <= cell.value * 1.5;
  if (near) at.value = { x: 0, y: 0 };
  lined.value = near;
}

let drag = null;
function down(e) {
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY };
}
function move(e) {
  if (!drag) return;
  at.value = { x: at.value.x + e.clientX - drag.x, y: at.value.y + e.clientY - drag.y };
  drag = { x: e.clientX, y: e.clientY };
  lined.value = false;
}
function up() {
  if (!drag) return;
  drag = null;
  settle();
}
function key(e) {
  const c = cell.value;
  const moves = { ArrowLeft: [-c, 0], ArrowRight: [c, 0], ArrowUp: [0, -c], ArrowDown: [0, c] };
  if (!moves[e.key]) return;
  e.preventDefault();
  at.value = { x: at.value.x + moves[e.key][0], y: at.value.y + moves[e.key][1] };
  settle();
}
</script>

<template>
  <div class="overlay-view">
    <div ref="area" class="area" :class="{ lined }" :style="{ height: `${areaH}px`, '--blur': `${cell * 0.5}px` }">
      <canvas ref="a" class="sheet fixed" :style="{ left: `${left}px`, top: '0px', width: `${sheetW}px`, height: `${sheetH}px` }" aria-hidden="true" />
      <canvas
        ref="b"
        class="sheet film"
        :class="{ lined }"
        :style="{ left: `${left}px`, top: '0px', width: `${sheetW}px`, height: `${sheetH}px`, transform: `translate(${at.x}px, ${at.y}px)` }"
        tabindex="0"
        role="img"
        :aria-label="words.aria"
        @touchstart.prevent
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
        @keydown="key"
      />
    </div>
    <p v-if="lined" class="done">{{ words.lined }}</p>
    <div class="row">
      <p class="small">{{ words.hint }}</p>
      <button type="button" class="ghost small" @click="placeAside">↺ {{ words.again }}</button>
    </div>
  </div>
</template>

<style scoped>
.overlay-view {
  margin: 10px 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.area {
  position: relative;
  overflow: hidden;
  touch-action: pan-y;
  user-select: none;
}
.sheet {
  position: absolute;
  touch-action: none;
  image-rendering: pixelated;
}
.fixed {
  background: #fff;
  outline: 1px solid rgb(0 0 0 / 0.25);
}
.film {
  background: rgb(120 170 255 / 0.16);
  outline: 2px dashed rgb(40 90 200 / 0.6);
  cursor: grab;
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.18);
}
.film:active {
  cursor: grabbing;
}
.film.lined {
  outline: 2px solid #16a34a;
  background: transparent;
  box-shadow: none;
  transition: transform 0.15s ease-out;
}
/* Lined up: the noise softens a little, as when you squint at the real
   sheets, and the message stands out. */
.area.lined .fixed {
  filter: blur(var(--blur)) brightness(1.7) contrast(1.3);
  transition: filter 0.8s ease-in;
}
.area.lined .film {
  opacity: 0;
}
.film:focus-visible {
  outline: 3px solid var(--accent, #c2410c);
}
.done {
  margin: 0;
  text-align: center;
  font-weight: 700;
  color: #15803d;
}
.row {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}
.row button {
  white-space: nowrap;
}
.small {
  margin: 0;
  font-size: 13px;
  opacity: 0.8;
}
</style>
