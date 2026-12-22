<script setup>
// Look at something printed through the phone. cam is a station's camera
// layer: { k: "r" } shows the camera through a red filter (the red noise
// fades, the blue message stays); { k: "g", n, w } puts a dark mask with
// windows over it, to line up with a letter grid poster by its corners.
// The camera opens only on a tap; nothing is recorded or sent.
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { MARGIN, MARK } from "../tools/camgrille/camgrille.js";
import { redFilter } from "./camera.js";

const props = defineProps({
  cam: { type: Object, required: true },
  words: { type: Object, required: true },
});

const W = 480;
const H = 640;
const on = ref(false);
const failed = ref(false);
const hold = ref(false);
const size = ref(84); // the mask's width, % of the view
const contrast = ref(50);
const canvas = ref(null);
const video = ref(null);
const photo = ref(null); // a chosen picture instead of the camera
let stream = null;
let frame = 0;

const red = computed(() => props.cam.k === "r");

function draw() {
  frame = requestAnimationFrame(draw);
  if (hold.value || !canvas.value) return;
  const src = photo.value || video.value;
  const sw = photo.value ? src.naturalWidth : src?.videoWidth;
  const sh = photo.value ? src.naturalHeight : src?.videoHeight;
  if (!sw || !sh) return;
  const ctx = canvas.value.getContext("2d", { willReadFrequently: red.value });
  // Fill the view, cropping what's beyond it (as the camera app does).
  const k = Math.max(W / sw, H / sh);
  ctx.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k);
  if (red.value) {
    const img = ctx.getImageData(0, 0, W, H);
    redFilter(img.data, contrast.value);
    ctx.putImageData(img, 0, 0);
  }
}

async function start() {
  on.value = true;
  failed.value = false;
  hold.value = false;
  photo.value = null;
  await nextTick();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
    video.value.srcObject = stream;
    await video.value.play();
  } catch {
    failed.value = true;
  }
  cancelAnimationFrame(frame);
  draw();
}

function stopStream() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

function close() {
  cancelAnimationFrame(frame);
  stopStream();
  on.value = false;
  photo.value = null;
}

function choose(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  stopStream();
  const img = new Image();
  img.onload = () => {
    photo.value = img;
    failed.value = false;
    hold.value = false;
  };
  img.src = URL.createObjectURL(file);
}

onBeforeUnmount(close);

// The mask, in a 300 × 400 view: the grid square in the middle, its windows
// and corner frames cut out of a dark cover.
const mask = computed(() => {
  if (red.value) return null;
  const { n, w } = props.cam;
  const side = (size.value / 100) * 300;
  const u = side / (n + 2 * MARGIN);
  const x0 = (300 - side) / 2;
  const y0 = (400 - side) / 2;
  const rect = (x, y, a) => `M${x.toFixed(1)} ${y.toFixed(1)}h${a.toFixed(1)}v${a.toFixed(1)}h${(-a).toFixed(1)}z`;
  const windows = w.map((k) => ({ x: x0 + (MARGIN + (k % n) + 0.06) * u, y: y0 + (MARGIN + Math.floor(k / n) + 0.06) * u, a: 0.88 * u }));
  const c = MARK * 1.7 * u; // a frame a little bigger than the printed square
  const far = (n + 2 * MARGIN - MARK / 2) * u;
  const near = (MARK / 2) * u;
  const corners = [[near, near], [far, near], [near, far], [far, far]].map(([cx, cy]) => ({ x: x0 + cx - c / 2, y: y0 + cy - c / 2, a: c }));
  const path = ["M0 0H300V400H0z", ...windows.map((r) => rect(r.x, r.y, r.a)), ...corners.map((r) => rect(r.x, r.y, r.a))].join("");
  return { path, windows, corners, grid: { x: x0 + MARGIN * u, y: y0 + MARGIN * u, a: n * u } };
});
</script>

<template>
  <div class="camera">
    <template v-if="!on">
      <button class="ghost" @click="start">{{ red ? words.red : words.grid }}</button>
      <p class="small">{{ red ? words.redHint : words.gridHint }}</p>
    </template>
    <template v-else>
      <div class="view">
        <video ref="video" class="feed" muted playsinline autoplay />
        <canvas ref="canvas" :width="W" :height="H" />
        <svg v-if="mask" class="mask" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
          <path :d="mask.path" fill-rule="evenodd" class="cover" />
          <rect :x="mask.grid.x" :y="mask.grid.y" :width="mask.grid.a" :height="mask.grid.a" class="edge" />
          <rect v-for="(r, i) in mask.windows" :key="'w' + i" :x="r.x" :y="r.y" :width="r.a" :height="r.a" class="win" />
          <rect v-for="(r, i) in mask.corners" :key="'c' + i" :x="r.x" :y="r.y" :width="r.a" :height="r.a" class="corner" />
        </svg>
        <p v-if="failed && !photo" class="fail">{{ words.noCamera }}</p>
      </div>
      <label v-if="mask" class="slide">
        {{ words.size }}
        <input type="range" min="40" max="100" v-model.number="size" />
      </label>
      <label v-else class="slide">
        {{ words.contrast }}
        <input type="range" min="0" max="100" v-model.number="contrast" />
      </label>
      <div class="row">
        <button class="ghost" @click="hold = !hold">{{ hold ? words.go : words.hold }}</button>
        <label class="ghost pick">
          {{ words.photo }}
          <input type="file" accept="image/*" capture="environment" @change="choose" />
        </label>
        <button class="ghost" @click="close">{{ words.close }}</button>
      </div>
      <p class="small">{{ words.private }}</p>
    </template>
  </div>
</template>

<style scoped>
.camera {
  margin: 12px 0;
}
.ghost {
  font: inherit;
  cursor: pointer;
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: transparent;
  color: inherit;
  border-radius: 12px;
  padding: 8px 14px;
}
.row .ghost {
  font-size: 14px;
  padding: 6px 12px;
}
.small {
  font-size: 13px;
  opacity: 0.75;
  margin: 6px 0 0;
}
.view {
  position: relative;
  width: min(100%, 480px);
  aspect-ratio: 3 / 4;
  margin: 0 auto;
  background: #111;
  border-radius: 12px;
  overflow: hidden;
}
.view canvas,
.view .mask {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
/* Kept in the page (some phones only play a video that's in it), unseen. */
.feed {
  position: absolute;
  width: 2px;
  height: 2px;
  opacity: 0;
  pointer-events: none;
}
.cover {
  fill: rgba(8, 8, 8, 0.9);
}
.edge {
  fill: none;
  stroke: rgba(255, 255, 255, 0.25);
  stroke-width: 0.6;
}
.win {
  fill: none;
  stroke: #fff;
  stroke-width: 0.8;
}
.corner {
  fill: none;
  stroke: #ffd23f;
  stroke-width: 1.6;
}
.fail {
  position: absolute;
  inset: auto 12px 12px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.75);
  color: #fff;
  font-size: 0.9rem;
}
.slide {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px auto 0;
  width: min(100%, 480px);
}
.slide input {
  flex: 1;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-top: 8px;
}
.pick {
  position: relative;
  cursor: pointer;
}
.pick input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
</style>
