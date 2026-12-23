<script setup>
// Look at something printed through the phone. cam is a station's camera
// layer: { k: "r" } shows the camera through a red filter (the red noise
// fades, the blue message stays); { k: "g", n, w } puts a dark mask with
// windows over it, on a letter grid poster: found by its black corners and
// drawn on it in perspective (automatic), or lined up by hand.
// The camera opens only on a tap; nothing is recorded or sent.
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { MARGIN, MARK } from "../tools/camgrille/camgrille.js";
import { redFilter } from "./camera.js";
import { findPoster, homography, project } from "./findPoster.js";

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
const auto = ref(true); // find the poster by itself, or line it up by hand
const seen = ref(false); // the poster is in view (automatic)
let corners = null; // where its corner squares were last seen, smoothed
let lost = 0; // frames since
let small = null; // a smaller copy of each frame to look in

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
  } else if (auto.value) follow(ctx);
}

// Automatic: look for the poster in a half-size copy of the frame, steady
// its corners across frames, and draw the mask on it in perspective.
const total = () => props.cam.n + 2 * MARGIN;
function follow(ctx) {
  small ||= Object.assign(document.createElement("canvas"), { width: W / 2, height: H / 2 });
  const sctx = small.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(canvas.value, 0, 0, W / 2, H / 2);
  const got = findPoster(sctx.getImageData(0, 0, W / 2, H / 2), { total: total(), mark: MARK });
  if (got) {
    const now = got.corners.map((p) => ({ x: p.x * 2, y: p.y * 2 }));
    const jump = corners ? Math.max(...now.map((p, i) => Math.hypot(p.x - corners[i].x, p.y - corners[i].y))) : Infinity;
    // Small moves are steadied; a big one is the phone moving: follow it.
    corners = jump < 25 ? now.map((p, i) => ({ x: corners[i].x * 0.5 + p.x * 0.5, y: corners[i].y * 0.5 + p.y * 0.5 })) : now;
    lost = 0;
  } else if (++lost > 6) corners = null;
  seen.value = !!corners;
  if (corners) paintMask(ctx, corners);
}

function paintMask(ctx, at) {
  const { n, w } = props.cam;
  const c = MARK / 2;
  const far = total() - MARK / 2;
  const Hm = homography([{ x: c, y: c }, { x: far, y: c }, { x: c, y: far }, { x: far, y: far }], at);
  if (!Hm) return;
  const quad = (x, y, a) => [project(Hm, x, y), project(Hm, x + a, y), project(Hm, x + a, y + a), project(Hm, x, y + a)];
  const trace = (pts) => {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
  };
  const windows = w.map((k) => quad(MARGIN + (k % n) + 0.06, MARGIN + Math.floor(k / n) + 0.06, 0.88));
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  windows.forEach(trace);
  ctx.fillStyle = "rgba(8, 8, 8, 0.9)";
  ctx.fill("evenodd");
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#fff";
  ctx.beginPath();
  windows.forEach(trace);
  ctx.stroke();
  // The corners it locked on to.
  ctx.strokeStyle = "#4ade80";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const p of at) {
    ctx.moveTo(p.x + 9, p.y);
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
  }
  ctx.stroke();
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
// and corner frames cut out of a dark cover. By hand; and in automatic mode
// too, lighter, until the poster is found (a guide to line it up, and a mask
// to see at all when the poster can't be found, as on a screen).
const guide = computed(() => auto.value && !seen.value);
const mask = computed(() => {
  if (red.value || (auto.value && seen.value)) return null;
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
        <svg v-if="mask" class="mask" :class="{ guide }" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
          <path :d="mask.path" fill-rule="evenodd" class="cover" />
          <rect :x="mask.grid.x" :y="mask.grid.y" :width="mask.grid.a" :height="mask.grid.a" class="edge" />
          <rect v-for="(r, i) in mask.windows" :key="'w' + i" :x="r.x" :y="r.y" :width="r.a" :height="r.a" class="win" />
          <rect v-for="(r, i) in mask.corners" :key="'c' + i" :x="r.x" :y="r.y" :width="r.a" :height="r.a" class="corner" />
        </svg>
        <p v-if="failed && !photo" class="fail">{{ words.noCamera }}</p>
        <p v-else-if="!red && auto" class="seek" :class="{ found: seen }" aria-live="polite">
          {{ seen ? words.found : words.seeking }}
        </p>
      </div>
      <div v-if="!red" class="modes" role="radiogroup">
        <button class="ghost" role="radio" :aria-checked="auto" :class="{ on: auto }" @click="auto = true">{{ words.auto }}</button>
        <button class="ghost" role="radio" :aria-checked="!auto" :class="{ on: !auto }" @click="auto = false">{{ words.byHand }}</button>
      </div>
      <label v-if="mask && !auto" class="slide">
        {{ words.size }}
        <input type="range" min="40" max="100" v-model.number="size" />
      </label>
      <label v-else-if="red" class="slide">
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
.guide .cover {
  fill: rgba(8, 8, 8, 0.6);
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
.seek {
  position: absolute;
  inset: 10px 10px auto;
  margin: 0;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 0.85rem;
  text-align: center;
}
.seek.found {
  background: rgba(22, 101, 52, 0.85);
}
.modes {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin-top: 8px;
}
.modes .on {
  background: color-mix(in srgb, var(--accent-primary, #b5502a) 18%, transparent);
  border-color: var(--accent-primary, #b5502a);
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
