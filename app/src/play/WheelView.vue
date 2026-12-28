<script setup>
// The cipher wheel on the phone: two rings of letters, one on the other.
// The players turn the inner ring (drag it round, or the arrow buttons) and
// read the message: each letter of it on the inner ring, the letter above it
// on the outer. The ring settles on a letter when let go.
import { computed, ref } from "vue";

const props = defineProps({
  wheel: { type: Object, required: true }, // { a, c, r, p?, n?, x? }
  words: { type: Object, required: true },
});

const letters = computed(() => [...props.wheel.a]);
const n = computed(() => letters.value.length);
const step = computed(() => 360 / n.value);
// Hebrew goes round the other way, as on the printed discs.
const dir = computed(() => (props.wheel.r ? -1 : 1));

const R = 150; // the outer ring's edge, in the drawing's units
const OUTER_TEXT = 132;
const INNER_EDGE = 114;
const INNER_TEXT = 97;

// The inner ring's turn in degrees; at rest a whole number of letters.
const turn = ref(0);
const turning = ref(false);
// How many letters the inner ring is turned by (0..n-1), as the clue says it.
const shift = computed(() => {
  const k = Math.round((-turn.value / step.value) * dir.value);
  return ((k % n.value) + n.value) % n.value;
});

const at = (i, r) => {
  const a = ((dir.value * i * step.value) * Math.PI) / 180;
  return { x: r * Math.sin(a), y: -r * Math.cos(a) };
};

function settle() {
  turn.value = Math.round(turn.value / step.value) * step.value;
}
function nudge(by) {
  settle();
  turn.value += by * step.value;
}

// Dragging round the centre turns the ring by the angle the finger moves.
const svg = ref(null);
let last = null;
// The finger from the centre, in the drawing's units (the view box's top
// has room for the pointer above the rings).
function fromCentre(e) {
  const r = svg.value.getBoundingClientRect();
  const k = (2 * R + 8) / r.width;
  return { x: (e.clientX - r.left) * k - (R + 4), y: (e.clientY - r.top) * k - (R + 16) };
}
function angleOf(e) {
  const { x, y } = fromCentre(e);
  return (Math.atan2(y, x) * 180) / Math.PI;
}
// A finger on the inner ring turns it; on the outer ring it scrolls the page.
const onInner = (e) => {
  const { x, y } = fromCentre(e);
  return Math.hypot(x, y) <= INNER_EDGE + 4;
};
function guard(e) {
  if (e.touches.length === 1 && onInner(e.touches[0])) e.preventDefault();
}
function down(e) {
  if (e.pointerType === "touch" && !onInner(e)) return;
  svg.value.setPointerCapture(e.pointerId);
  last = angleOf(e);
  turning.value = true;
}
function move(e) {
  if (last == null) return;
  const a = angleOf(e);
  let d = a - last;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  turn.value += d;
  last = a;
}
function up() {
  if (last == null) return;
  last = null;
  turning.value = false;
  settle();
}
function key(e) {
  if (e.key === "ArrowLeft" || e.key === "ArrowDown") nudge(-1);
  else if (e.key === "ArrowRight" || e.key === "ArrowUp") nudge(1);
  else return;
  e.preventDefault();
}
</script>

<template>
  <div class="wheel-view">
    <p class="cipher" :dir="wheel.r ? 'rtl' : 'ltr'">{{ wheel.c }}</p>
    <p v-if="wheel.p" class="clue">{{ words.pair(wheel.p[0], wheel.p[1]) }}</p>
    <p v-else-if="wheel.n != null" class="clue">{{ words.number(wheel.n) }}</p>
    <p v-if="wheel.x" class="clue" dir="auto">{{ wheel.x }}</p>

    <svg
      ref="svg"
      class="discs"
      :viewBox="`${-R - 4} ${-R - 16} ${2 * R + 8} ${2 * R + 20}`"
      role="slider"
      tabindex="0"
      :aria-label="words.aria"
      :aria-valuenow="shift"
      aria-valuemin="0"
      :aria-valuemax="n - 1"
      :aria-valuetext="`${letters[0]} → ${letters[shift]}`"
      @touchstart="guard"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @keydown="key"
    >
      <circle :r="R + 3" class="focus-ring" />
      <!-- The outer ring stays. -->
      <circle :r="R" class="outer" />
      <line
        v-for="(_, i) in letters"
        :key="`so${i}`"
        :x1="at(i + 0.5, INNER_EDGE).x" :y1="at(i + 0.5, INNER_EDGE).y"
        :x2="at(i + 0.5, R).x" :y2="at(i + 0.5, R).y"
        class="sep"
      />
      <text
        v-for="(ch, i) in letters"
        :key="`o${i}`"
        :transform="`rotate(${dir * i * step}) translate(0 ${-OUTER_TEXT})`"
        class="letter"
      >{{ ch }}</text>
      <!-- The inner ring turns. -->
      <g :style="{ transform: `rotate(${turn}deg)` }" :class="{ moving: turning }" class="inner-g">
        <circle :r="INNER_EDGE" class="inner" />
        <circle :r="INNER_EDGE - 34" class="hub" />
        <line
          v-for="(_, i) in letters"
          :key="`si${i}`"
          :x1="at(i + 0.5, INNER_EDGE - 34).x" :y1="at(i + 0.5, INNER_EDGE - 34).y"
          :x2="at(i + 0.5, INNER_EDGE).x" :y2="at(i + 0.5, INNER_EDGE).y"
          class="sep"
        />
        <text
          v-for="(ch, i) in letters"
          :key="`i${i}`"
          :transform="`rotate(${dir * i * step}) translate(0 ${-INNER_TEXT})`"
          class="letter in"
        >{{ ch }}</text>
        <path d="M0 -40 l-7 14 h14 z" class="mark" />
      </g>
      <circle r="5" class="pin" />
      <!-- Where to read: the top. -->
      <path :d="`M0 ${-R - 2} l-6 -10 h12 z`" class="top" />
    </svg>

    <div class="turns" dir="ltr">
      <button type="button" class="ghost" @click="nudge(-1)" :aria-label="words.left">↺</button>
      <span class="now" dir="ltr">{{ letters[0] }} ↓ {{ letters[shift] }}</span>
      <button type="button" class="ghost" @click="nudge(1)" :aria-label="words.right">↻</button>
    </div>
    <p class="small">{{ words.hint }}</p>
  </div>
</template>

<style scoped>
.wheel-view {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  margin: 10px 0;
}
.cipher {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--soft, rgb(0 0 0 / 0.05));
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
  word-break: break-word;
}
.clue {
  margin: 0;
  text-align: center;
}
.discs {
  width: min(100%, 360px);
  align-self: center;
  touch-action: pan-y;
  user-select: none;
  cursor: grab;
}
.discs:active {
  cursor: grabbing;
}
.discs:focus {
  outline: none;
}
.focus-ring {
  fill: none;
  stroke: transparent;
  stroke-width: 4;
}
.discs:focus-visible .focus-ring {
  stroke: var(--accent, #c2410c);
}
.outer {
  fill: #fff;
  stroke: #222;
  stroke-width: 1.5;
}
.inner {
  fill: #f6ead8;
  stroke: #222;
  stroke-width: 1.5;
}
.hub {
  fill: #fdf8f0;
  stroke: #222;
  stroke-width: 1;
}
.inner-g {
  transition: transform 0.18s ease-out;
}
.inner-g.moving {
  transition: none;
}
.sep {
  stroke: #999;
  stroke-width: 0.8;
}
.letter {
  font-size: 17px;
  font-weight: 700;
  fill: #111;
  text-anchor: middle;
  dominant-baseline: central;
}
.letter.in {
  fill: #7a2e0e;
}
.mark {
  fill: #7a2e0e;
}
.pin {
  fill: #444;
}
.top {
  fill: var(--accent, #c2410c);
}
.turns {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
}
.turns button {
  font-size: 22px;
  min-width: 52px;
}
.now {
  font-weight: 700;
  min-width: 60px;
  text-align: center;
}
.small {
  margin: 0;
  font-size: 13px;
  opacity: 0.8;
  text-align: center;
}
</style>
