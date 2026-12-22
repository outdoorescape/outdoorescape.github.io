<script setup>
// A small map to pick a place: drag to move, the wheel or +/− to zoom, a tap
// to put the place there. Tiles from OpenStreetMap, no map library. The
// range ("within r m") shows as a circle round the place.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { t } from "../i18n.js";
import { fromWorld, metresPerPixel, toWorld } from "./mapMath.js";

const props = defineProps({
  point: { type: Object, default: null }, // { lat, lon }
  radius: { type: Number, default: 25 },
});
const emit = defineEmits(["pick"]);

const MIN_Z = 3;
const MAX_Z = 19;
const box = ref(null);
const width = ref(600);
const height = 340;
// Without a place yet: the whole country, roughly.
const z = ref(props.point ? 18 : 7);
const center = ref(props.point ? { ...props.point } : { lat: 31.4, lon: 34.9 });

let observer;
onMounted(() => {
  observer = new ResizeObserver(([e]) => (width.value = Math.round(e.contentRect.width) || 600));
  observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());

// When the place changes from outside (typed, "where I am"), go there.
let picked = ""; // the place this map just set, which needs no move
watch(
  () => props.point && `${props.point.lat},${props.point.lon}`,
  (k, old) => {
    if (!k || k === picked) return;
    center.value = { ...props.point };
    if (!old) z.value = 18;
  },
);

const c = computed(() => toWorld(center.value, z.value));
const tiles = computed(() => {
  const n = 2 ** z.value;
  const left = c.value.x - width.value / 2;
  const top = c.value.y - height / 2;
  const out = [];
  for (let ty = Math.floor(top / 256); ty <= Math.floor((top + height) / 256); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(left / 256); tx <= Math.floor((left + width.value) / 256); tx++) {
      const wx = ((tx % n) + n) % n;
      out.push({
        key: `${z.value}/${tx}/${ty}`,
        src: `https://tile.openstreetmap.org/${z.value}/${wx}/${ty}.png`,
        x: tx * 256 - left,
        y: ty * 256 - top,
      });
    }
  }
  return out;
});
const marker = computed(() => {
  if (!props.point) return null;
  const p = toWorld(props.point, z.value);
  return {
    x: p.x - c.value.x + width.value / 2,
    y: p.y - c.value.y + height / 2,
    r: props.radius / metresPerPixel(props.point.lat, z.value),
  };
});

function zoomAt(dz, sx = width.value / 2, sy = height / 2) {
  const nz = Math.min(MAX_Z, Math.max(MIN_Z, z.value + dz));
  if (nz === z.value) return;
  // Keep the spot under the pointer where it is.
  const at = fromWorld({ x: c.value.x + sx - width.value / 2, y: c.value.y + sy - height / 2 }, z.value);
  const p = toWorld(at, nz);
  center.value = fromWorld({ x: p.x - (sx - width.value / 2), y: p.y - (sy - height / 2) }, nz);
  z.value = nz;
}
function panBy(dx, dy) {
  center.value = fromWorld({ x: c.value.x + dx, y: c.value.y + dy }, z.value);
}

// Dragging moves the map; a press that hardly moves puts the place there.
let drag = null;
function down(e) {
  if (e.button !== 0) return;
  box.value.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
}
function move(e) {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  panBy(-dx, -dy);
}
function up(e) {
  if (!drag) return;
  const wasTap = drag.moved < 6;
  drag = null;
  if (!wasTap) return;
  const r = box.value.getBoundingClientRect();
  pickAt(e.clientX - r.left, e.clientY - r.top);
}
function pickAt(sx, sy) {
  const p = fromWorld({ x: c.value.x + sx - width.value / 2, y: c.value.y + sy - height / 2 }, z.value);
  const at = { lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) };
  picked = `${at.lat},${at.lon}`;
  emit("pick", at);
}
function wheel(e) {
  const r = box.value.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top);
}
function key(e) {
  const step = 80;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[e.key]) panBy(...moves[e.key]);
  else if (e.key === "+" || e.key === "=") zoomAt(1);
  else if (e.key === "-") zoomAt(-1);
  else if (e.key === "Enter" || e.key === " ") pickAt(width.value / 2, height / 2);
  else return;
  e.preventDefault();
}

// Looking a place up by name (OpenStreetMap's search, one request per search).
const query = ref("");
const found = ref(null); // null | [] | [{ name, lat, lon }]
const searching = ref(false);
async function search() {
  const q = query.value.trim();
  if (!q) return;
  searching.value = true;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}&accept-language=${document.documentElement.lang || "he"}`;
    const list = await (await fetch(url)).json();
    found.value = list.map((x) => ({ name: x.display_name, lat: +x.lat, lon: +x.lon }));
    if (found.value.length) goTo(found.value[0]);
  } catch {
    found.value = [];
  } finally {
    searching.value = false;
  }
}
function goTo(f) {
  center.value = { lat: f.lat, lon: f.lon };
  z.value = 17;
}
</script>

<template>
  <div class="mappick">
    <form class="search" @submit.prevent="search">
      <input type="search" v-model="query" :placeholder="t('map.searchPh')" :aria-label="t('map.search')" />
      <button type="submit" :disabled="searching || !query.trim()">🔎 {{ t("map.search") }}</button>
    </form>
    <ul v-if="found && found.length > 1" class="found">
      <li v-for="f in found" :key="`${f.lat},${f.lon}`">
        <button type="button" class="link" @click="goTo(f)">{{ f.name }}</button>
      </li>
    </ul>
    <p v-else-if="found && !found.length" class="note">{{ t("map.none") }}</p>

    <div
      ref="box"
      class="map"
      :style="{ height: `${height}px` }"
      tabindex="0"
      role="application"
      :aria-label="t('map.aria')"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="drag = null"
      @wheel.prevent="wheel"
      @keydown="key"
    >
      <img
        v-for="tl in tiles"
        :key="tl.key"
        :src="tl.src"
        alt=""
        draggable="false"
        class="tile"
        :style="{ transform: `translate(${tl.x}px, ${tl.y}px)` }"
      />
      <svg class="over" :width="width" :height="height" aria-hidden="true">
        <g v-if="marker">
          <circle :cx="marker.x" :cy="marker.y" :r="Math.max(marker.r, 3)" class="range" />
          <path :d="`M${marker.x} ${marker.y} l-9 -22 a10 10 0 1 1 18 0 z`" class="pin" />
          <circle :cx="marker.x" :cy="marker.y - 24" r="3.5" fill="#fff" />
        </g>
        <path :d="`M${width / 2 - 7} ${height / 2}h14M${width / 2} ${height / 2 - 7}v14`" class="cross" />
      </svg>
      <div class="zoom" @pointerdown.stop>
        <button type="button" @click="zoomAt(1)" :aria-label="t('map.zoomIn')">+</button>
        <button type="button" @click="zoomAt(-1)" :aria-label="t('map.zoomOut')">−</button>
      </div>
      <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" @pointerdown.stop>© OpenStreetMap</a>
    </div>
    <p class="note">{{ t("map.how") }}</p>
  </div>
</template>

<style scoped>
.mappick {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.search {
  display: flex;
  gap: 6px;
}
.search input {
  flex: 1;
  min-width: 0;
}
.found {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
}
.found .link {
  background: none;
  border: 0;
  padding: 2px 0;
  color: var(--accent);
  cursor: pointer;
  text-align: start;
  font: inherit;
}
.map {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #e8e4da;
  cursor: crosshair;
  touch-action: none;
  user-select: none;
  direction: ltr;
}
.map:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
.tile {
  position: absolute;
  left: 0;
  top: 0;
  width: 256px;
  height: 256px;
  pointer-events: none;
}
.over {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.range {
  fill: rgb(220 38 38 / 0.15);
  stroke: #dc2626;
  stroke-width: 2;
}
.pin {
  fill: #dc2626;
  stroke: #fff;
  stroke-width: 1.5;
}
.cross {
  stroke: rgb(0 0 0 / 0.35);
  stroke-width: 1.5;
}
.zoom {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.zoom button {
  width: 32px;
  height: 32px;
  padding: 0;
  font-size: 18px;
  line-height: 1;
}
.credit {
  position: absolute;
  bottom: 0;
  right: 0;
  padding: 1px 5px;
  font-size: 10px;
  background: rgb(255 255 255 / 0.8);
  color: #333;
}
.note {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}
</style>
