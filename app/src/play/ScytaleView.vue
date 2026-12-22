<script setup>
// A scytale on the phone: the strip wound on a rod. The players choose how
// thick the rod is (how many letters go round it) and turn it (drag up or
// down, or the buttons). On the right rod, the letters facing them read a
// piece of the message along it; turning shows the next piece.
import { computed, ref } from "vue";
import { windStrip } from "./phonePuzzles.js";

const props = defineProps({
  scytale: { type: Object, required: true }, // { s: the strip's letters, r: right to left }
  words: { type: Object, required: true },
});

const letters = [...props.scytale.s];
const rtl = !!props.scytale.r;
const MIN_K = 2;
const maxK = Math.max(MIN_K, Math.min(16, Math.floor(letters.length / 2)));
const k = ref(MIN_K);
const front = ref(0); // the row facing the players (fractional while turning)

const rows = computed(() => windStrip(letters, k.value));
const turns = computed(() => rows.value[0]?.length || 0);
const PITCH = 32; // px along the rod for each turn
const PAD = 22;
const R = computed(() => 30 + k.value * 3); // a thicker rod for more letters
const width = computed(() => (turns.value + 1) * PITCH + 2 * PAD);
const height = computed(() => 2 * R.value + 24);
const cy = computed(() => height.value / 2);
const step = computed(() => 360 / k.value);

const xOf = (pos) => (rtl ? width.value - PAD - pos : PAD + pos);
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

// Every letter that faces the players enough to be seen.
const shown = computed(() => {
  const out = [];
  rows.value.forEach((row, r) => {
    const phi = wrap((r - front.value) * step.value);
    if (Math.abs(phi) > 80) return;
    const c = Math.cos((phi * Math.PI) / 180);
    const y = cy.value + R.value * Math.sin((phi * Math.PI) / 180);
    row.forEach((ch, t) => {
      if (!ch) return;
      out.push({ key: `${r}-${t}`, ch, x: xOf((t + r / k.value) * PITCH + PITCH / 2), y, c, here: Math.abs(phi) < step.value / 2 });
    });
  });
  return out;
});
// The strip's edges, winding round the rod.
const edges = computed(() => {
  const out = [];
  for (let t = -1; t <= turns.value + 1; t++) {
    let d = "";
    for (let phi = -88; phi <= 88; phi += 8) {
      const rho = front.value + (phi / 360) * k.value;
      const x = xOf((t + rho / k.value - 1 / (2 * k.value)) * PITCH + PITCH / 2);
      const y = cy.value + R.value * Math.sin((phi * Math.PI) / 180);
      d += `${d ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    out.push(d);
  }
  return out;
});

function setK(by) {
  k.value = Math.min(maxK, Math.max(MIN_K, k.value + by));
  front.value = 0;
}
function turn(by) {
  front.value = (((Math.round(front.value) + by) % k.value) + k.value) % k.value;
}

// Dragging up or down turns the rod.
let drag = null;
function down(e) {
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = e.clientY;
}
function move(e) {
  if (drag == null) return;
  const perRow = (2 * Math.PI * R.value) / k.value;
  front.value += (drag - e.clientY) / perRow;
  drag = e.clientY;
}
function up() {
  if (drag == null) return;
  drag = null;
  turn(0);
}
function key(e) {
  const keys = { ArrowUp: () => turn(1), ArrowDown: () => turn(-1), "+": () => setK(1), "-": () => setK(-1) };
  if (!keys[e.key]) return;
  e.preventDefault();
  keys[e.key]();
}
</script>

<template>
  <div class="scytale-view">
    <div class="thick">
      <button type="button" class="ghost" :disabled="k <= MIN_K" @click="setK(-1)" :aria-label="words.thinner">−</button>
      <span>{{ words.thickness(k) }}</span>
      <button type="button" class="ghost" :disabled="k >= maxK" @click="setK(1)" :aria-label="words.thicker">+</button>
    </div>
    <div class="scroll">
      <svg
        class="rod"
        :width="width"
        :height="height"
        :viewBox="`0 0 ${width} ${height}`"
        tabindex="0"
        role="img"
        :aria-label="words.aria"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
        @keydown="key"
      >
        <defs>
          <linearGradient id="sc-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#c9bba3" />
            <stop offset="0.3" stop-color="#f4ecdc" />
            <stop offset="0.5" stop-color="#fffaf0" />
            <stop offset="0.7" stop-color="#f4ecdc" />
            <stop offset="1" stop-color="#b8a98f" />
          </linearGradient>
          <linearGradient id="sc-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#5b3a1e" />
            <stop offset="0.5" stop-color="#a0713f" />
            <stop offset="1" stop-color="#4a2f17" />
          </linearGradient>
          <clipPath id="sc-clip">
            <rect :x="PAD - 4" :y="cy - R" :width="width - 2 * PAD + 8" :height="2 * R" />
          </clipPath>
        </defs>
        <!-- The rod's ends stick out of the strip. -->
        <rect x="2" :y="cy - R" :width="width - 4" :height="2 * R" rx="8" fill="url(#sc-wood)" />
        <rect :x="PAD - 4" :y="cy - R" :width="width - 2 * PAD + 8" :height="2 * R" fill="url(#sc-paper)" />
        <g clip-path="url(#sc-clip)">
          <path v-for="(d, i) in edges" :key="i" :d="d" class="edge" />
          <rect :x="PAD - 4" :y="cy - 13" :width="width - 2 * PAD + 8" height="26" class="band" />
          <text
            v-for="l in shown"
            :key="l.key"
            :x="l.x"
            :y="l.y"
            :class="{ here: l.here }"
            :opacity="0.2 + 0.8 * l.c"
            :transform="`translate(${l.x} ${l.y}) scale(1 ${Math.max(0.15, l.c)}) translate(${-l.x} ${-l.y})`"
            class="letter"
          >{{ l.ch }}</text>
        </g>
      </svg>
    </div>
    <div class="turns">
      <button type="button" class="ghost" @click="turn(-1)" :aria-label="words.turnDown">▼</button>
      <span class="small">{{ words.turnHint }}</span>
      <button type="button" class="ghost" @click="turn(1)" :aria-label="words.turnUp">▲</button>
    </div>
    <p class="small">{{ words.hint }}</p>
  </div>
</template>

<style scoped>
.scytale-view {
  margin: 10px 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.thick,
.turns {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}
.thick button,
.turns button {
  min-width: 48px;
  font-size: 20px;
}
.thick span {
  font-weight: 700;
  min-width: 120px;
  text-align: center;
}
.scroll {
  overflow-x: auto;
}
.rod {
  display: block;
  margin: 0 auto;
  touch-action: pan-x;
  user-select: none;
  cursor: ns-resize;
}
.rod:focus-visible {
  outline: 3px solid var(--accent, #c2410c);
  outline-offset: 2px;
}
.edge {
  fill: none;
  stroke: rgb(90 70 40 / 0.45);
  stroke-width: 1.2;
}
.band {
  fill: rgb(255 210 80 / 0.22);
}
.letter {
  font-size: 20px;
  font-weight: 600;
  fill: #3a2a1a;
  text-anchor: middle;
  dominant-baseline: central;
}
.letter.here {
  font-weight: 800;
  fill: #111;
}
.small {
  margin: 0;
  font-size: 13px;
  opacity: 0.8;
  text-align: center;
}
</style>
