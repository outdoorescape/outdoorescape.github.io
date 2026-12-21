<script setup>
// The compass lock on the phone: the rose turns with the phone, and facing
// one of the eight directions steadily for a moment enters it. To enter the
// same direction twice, turn away and back. Phones without a compass (or
// when it isn't allowed) tap the directions on the rose instead.
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { COMPASS, COMPASS_NAMES } from "./locks.js";

const props = defineProps({
  modelValue: { type: String, default: "" }, // the entered arrows
  length: { type: [Number, String], default: "" },
  words: { type: Object, required: true },
});
const emit = defineEmits(["update:modelValue"]);

const HOLD_MS = 1100;
const TOLERANCE = 20; // degrees either side of a direction

const entered = computed(() => [...props.modelValue]);
const want = computed(() => parseInt(props.length, 10) || 0);
const full = computed(() => want.value > 0 && entered.value.length >= want.value);

const mode = ref("idle"); // idle | compass | tap | none
const heading = ref(null);
const holding = ref(-1); // the direction being held
const progress = ref(0);
let holdStart = 0;
let armed = true; // false until the phone leaves the direction just entered
let lastSector = -1;
let gotReading = false;

function add(k) {
  if (full.value) return;
  emit("update:modelValue", props.modelValue + COMPASS[k]);
  navigator.vibrate?.(60);
}
const back = () => emit("update:modelValue", entered.value.slice(0, -1).join(""));
const clear = () => emit("update:modelValue", "");

function onHeading(h) {
  gotReading = true;
  const angle = (screen.orientation?.angle || 0) % 360;
  const deg = (((h + angle) % 360) + 360) % 360;
  heading.value = deg;
  const k = Math.round(deg / 45) % 8;
  const off = Math.abs(((deg - k * 45 + 540) % 360) - 180);
  const inside = off <= TOLERANCE;
  if (!inside || k !== lastSector) {
    if (k !== lastSector) armed = true;
    lastSector = inside ? k : -1;
    holding.value = inside && armed ? k : -1;
    holdStart = performance.now();
    progress.value = 0;
    return;
  }
  if (!armed || full.value) return;
  progress.value = Math.min(1, (performance.now() - holdStart) / HOLD_MS);
  if (progress.value >= 1) {
    add(k);
    armed = false;
    holding.value = -1;
    progress.value = 0;
  }
}

// iOS gives a compass heading; Firefox for Android an absolute angle on the same event.
function fromIos(e) {
  if (e.webkitCompassHeading != null) onHeading(e.webkitCompassHeading);
  else if (e.absolute && e.alpha != null) onHeading(360 - e.alpha);
}
const fromAbsolute = (e) => e.alpha != null && e.absolute !== false && onHeading(360 - e.alpha);
let tick;
function stopListening() {
  removeEventListener("deviceorientation", fromIos);
  removeEventListener("deviceorientationabsolute", fromAbsolute);
  clearInterval(tick);
}

async function start() {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      if ((await DeviceOrientationEvent.requestPermission()) !== "granted") return (mode.value = "none");
    }
  } catch {
    return (mode.value = "none");
  }
  mode.value = "compass";
  addEventListener("deviceorientation", fromIos);
  addEventListener("deviceorientationabsolute", fromAbsolute);
  // Keep the hold moving while the phone is perfectly still (no new events).
  tick = setInterval(() => heading.value != null && onHeading(heading.value - (screen.orientation?.angle || 0)), 100);
  setTimeout(() => {
    if (!gotReading && mode.value === "compass") {
      stopListening();
      mode.value = "none";
    }
  }, 3000);
}
onBeforeUnmount(stopListening);
watch(full, (f) => f && (holding.value = -1));

// Wrong code: shake and start over.
const shaking = ref(false);
function shake() {
  shaking.value = true;
  setTimeout(() => {
    shaking.value = false;
    clear();
  }, 500);
}
defineExpose({ shake });

const R = 100;
const labels = COMPASS_NAMES.map((name, k) => {
  const a = (k * 45 * Math.PI) / 180;
  const r = k % 2 ? 70 : 74;
  return { name, k, x: R + r * Math.sin(a), y: R - r * Math.cos(a), major: k % 2 === 0 };
});
const roseTurn = computed(() => (mode.value === "compass" && heading.value != null ? -heading.value : 0));
const slots = computed(() => {
  const n = Math.max(want.value, entered.value.length + (full.value ? 0 : 1));
  return Array.from({ length: n }, (_, i) => entered.value[i] || "");
});
</script>

<template>
  <div class="compass" :class="{ shaking }">
    <div class="slots" dir="ltr">
      <span v-for="(s, i) in slots" :key="i" class="slot" :class="{ filled: s }">{{ s }}</span>
    </div>

    <svg class="rose" viewBox="0 0 200 200" :class="mode">
      <g :transform="`rotate(${roseTurn} ${R} ${R})`">
        <circle :cx="R" :cy="R" r="96" class="ring" />
        <path
          v-for="l in labels" :key="`w${l.k}`"
          :d="`M${R} ${R} L${R + 96 * Math.sin(((l.k * 45 - 22.5) * Math.PI) / 180)} ${R - 96 * Math.cos(((l.k * 45 - 22.5) * Math.PI) / 180)} A96 96 0 0 1 ${R + 96 * Math.sin(((l.k * 45 + 22.5) * Math.PI) / 180)} ${R - 96 * Math.cos(((l.k * 45 + 22.5) * Math.PI) / 180)} Z`"
          class="wedge" :class="{ hold: holding === l.k }"
          :style="holding === l.k ? { fillOpacity: 0.15 + 0.6 * progress } : null"
          :tabindex="mode === 'compass' ? null : 0"
          :role="mode === 'compass' ? null : 'button'"
          :aria-label="mode === 'compass' ? null : l.name"
          @click="mode !== 'compass' && add(l.k)"
          @keydown.enter.space.prevent="mode !== 'compass' && add(l.k)"
        />
        <text
          v-for="l in labels" :key="l.k" :x="l.x" :y="l.y"
          text-anchor="middle" dominant-baseline="central" :class="['label', { major: l.major, north: l.k === 0 }]"
          :transform="`rotate(${-roseTurn} ${l.x} ${l.y})`"
        >{{ l.name }}</text>
        <circle :cx="R" :cy="R" r="22" class="hub" />
      </g>
      <polygon v-if="mode === 'compass'" :points="`${R},6 ${R - 9},26 ${R + 9},26`" class="pointer" />
    </svg>

    <p v-if="mode === 'compass' && heading == null" class="note">{{ words.compassWait }}</p>
    <p v-else-if="mode === 'compass'" class="note">{{ words.compassHow }} <b><bdi dir="ltr">{{ Math.round(heading) }}°</bdi></b></p>
    <p v-else-if="mode === 'none'" class="note">{{ words.compassNone }}</p>
    <p v-else-if="mode === 'tap'" class="note">{{ words.compassTap }}</p>

    <div class="buttons">
      <button v-if="mode === 'idle' || mode === 'tap'" type="button" class="start" @click="start">🧭 {{ words.compassStart }}</button>
      <button v-if="mode === 'idle' || mode === 'compass'" type="button" @click="stopListening(), (mode = 'tap')">👆 {{ words.compassTapMode }}</button>
      <button type="button" :disabled="!entered.length" @click="back">⌫</button>
    </div>
  </div>
</template>

<style scoped>
.compass {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.slots {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}
.slot {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  border: 2px dashed color-mix(in srgb, var(--ink-muted) 50%, transparent);
  display: grid;
  place-items: center;
  font-size: 22px;
}
.slot.filled {
  border-style: solid;
  border-color: var(--accent-primary);
  color: var(--accent-primary);
}
.rose {
  width: min(78vw, 260px);
  height: auto;
  touch-action: manipulation;
}
.ring {
  fill: var(--bg-surface, #f2e8d9);
  stroke: var(--ink-primary);
  stroke-width: 2;
}
.wedge:focus-visible {
  outline: none;
  fill-opacity: 0.25;
  stroke: var(--accent-primary);
  stroke-width: 2.5;
}
.wedge {
  fill: var(--accent-primary);
  fill-opacity: 0;
  stroke: color-mix(in srgb, var(--ink-muted) 30%, transparent);
  stroke-width: 0.6;
}
.rose.tap .wedge,
.rose.none .wedge,
.rose.idle .wedge {
  cursor: pointer;
}
.rose.tap .wedge:active,
.rose.none .wedge:active {
  fill-opacity: 0.4;
}
.label {
  font: 700 11px system-ui, sans-serif;
  fill: var(--ink-muted);
  pointer-events: none;
}
.label.major {
  font-size: 15px;
  fill: var(--ink-primary);
}
.label.north {
  fill: var(--accent-primary);
}
.hub {
  fill: var(--ink-primary);
}
.pointer {
  fill: var(--accent-primary);
}
.note {
  margin: 0;
  text-align: center;
  font-size: 14px;
  color: var(--ink-muted);
}
.buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}
.buttons button {
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: transparent;
  color: inherit;
  border-radius: 12px;
  padding: 7px 14px;
  font: inherit;
  font-size: 15px;
}
.buttons .start {
  border-color: var(--accent-primary);
  color: var(--accent-primary);
  font-weight: 700;
}
.shaking {
  animation: shake 0.45s;
}
@keyframes shake {
  20%, 60% { transform: translateX(-8px); }
  40%, 80% { transform: translateX(8px); }
}
</style>
