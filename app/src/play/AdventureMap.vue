<script setup>
// The game as a hand-drawn treasure map: one inked trail from stop to stop,
// ending at an X with the treasure. Solved stops are ticked, the one being
// solved glows, the rest wait locked. When a station is solved the trail
// inks itself on to the next stop and the footprints walk along it. Tapping a
// stop that's open or solved goes to its card. Warm-ups hang on twigs off the
// trail, below the main station they go with.
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { legPath, pointAt, trailLayout } from "./mapLayout.js";

const props = defineProps({
  n: { type: Number, required: true },
  solved: { type: Array, required: true }, // per station: solved?
  open: { type: Array, required: true }, // per station: open?
  icons: { type: Array, default: () => [] },
  titles: { type: Array, default: () => [] }, // per station: its name, once open
  rtl: { type: Boolean, default: false },
  found: { type: Boolean, default: false }, // the treasure is found
  label: { type: String, default: "" },
  warm: { type: Array, default: () => [] }, // the warm-up stations
  labels: { type: Array, default: () => [] }, // what each is called: 1, 2, 2א…
  theme: { type: String, default: "" },
  seed: { type: String, default: "" },
});
const emit = defineEmits(["go"]);

const map = computed(() => trailLayout(props.n, props.warm, { rtl: props.rtl, seed: props.seed, theme: props.theme }));
const isWarm = (i) => props.warm.includes(i);
const stateOf = (i) => (props.solved[i] ? "done" : props.open[i] ? "now" : "wait");
// How many main stops are behind the players: the trail is walked up to the next one.
const reached = computed(() => {
  const { mains } = map.value;
  let k = 0;
  while (k < mains.length && props.solved[mains[k]]) k++;
  return k;
});
const target = computed(() => (props.found ? map.value.total : map.value.cum[reached.value] || 0));

// The walked length shown, eased towards the target when it moves on.
const shown = ref(target.value);
let raf = 0;
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
watch(target, (to, from) => {
  cancelAnimationFrame(raf);
  if (still() || to < from || typeof requestAnimationFrame !== "function") {
    shown.value = to;
    return;
  }
  const start = performance.now(), begin = shown.value, ms = 1400;
  const tick = (now) => {
    const t = Math.min(1, (now - start) / ms);
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    shown.value = begin + (to - begin) * e;
    if (t < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
const walking = computed(() => Math.abs(shown.value - target.value) > 0.5);
// The leg after the stop being solved, dotted in the trail's ink: where the
// answer leads (the chest, after the last stop).
const nextLeg = computed(() => {
  const { cum, mains } = map.value;
  if (props.found || reached.value >= mains.length) return "";
  return legPath(map.value, cum[reached.value], cum[reached.value + 1]);
});
const walker = computed(() => pointAt(map.value, shown.value));

// A stop's name under it, once it's open; short enough to sit between stops.
const nameOf = (i) => {
  const t = (props.titles[i] || "").trim();
  return t.length > 13 ? `${t.slice(0, 12).trim()}…` : t;
};

// Pen strokes for the scenery, drawn around (0, 0) about 24 wide.
const DOODLES = {
  dune: "M-13 5 Q-5 -5 3 1 Q8 4 13 5 M-4 9 Q1 5 7 9",
  rock: "M-9 6 L-7 -1 L-2 -6 L5 -4 L9 6 Z M-2 -6 L0 2",
  cactus: "M0 10 V-9 M0 1 H-5 V-5 M0 3 H5 V-3 M-6 10 H6",
  mountain: "M-13 8 L-4 -8 L1 -1 L5 -5 L13 8 M-6 -5 L-4 -3 L-2 -5",
  palm: "M0 10 Q1 2 -1 -6 M-1 -6 Q-7 -9 -11 -3 M-1 -6 Q5 -10 10 -4 M-1 -6 Q-3 -12 -8 -12 M-1 -6 Q3 -12 7 -11",
  tree: "M0 10 V3 M-6 4 Q-9 -3 -4 -6 Q0 -12 4 -6 Q9 -3 6 4 Z",
  flower: "M0 10 V-1 M0 5 Q4 3 5 0 M-4 -9 V-3 Q0 1 4 -3 V-9 L2 -6 L0 -10 L-2 -6 Z",
  wave: "M-13 -2 q3.25 -4 6.5 0 t6.5 0 t6.5 0 t6.5 0 M-8 5 q3 -3.5 6 0 t6 0 t6 0",
  star: "M0 -7 L1.6 -1.6 L7 0 L1.6 1.6 L0 7 L-1.6 1.6 L-7 0 L-1.6 -1.6 Z",
};
</script>

<template>
  <nav class="trail" :aria-label="label">
    <svg :viewBox="`0 0 ${map.width} ${map.height}`" role="img" :aria-label="label">
      <rect class="edge" x="5" y="5" :width="map.width - 10" :height="map.height - 10" rx="12" />

      <g class="scenery" aria-hidden="true">
        <path
          v-for="(d, k) in map.scenery"
          :key="`s${k}`"
          :d="DOODLES[d.kind]"
          :class="d.kind"
          :transform="`translate(${d.x} ${d.y}) scale(${d.flip ? -d.s : d.s} ${d.s})`"
        />
      </g>

      <g class="compass" aria-hidden="true" :transform="`translate(${map.compass.x} ${map.compass.y})`">
        <circle r="11" />
        <path d="M0 -9 L3 0 L0 9 L-3 0 Z" />
        <path d="M0 -9 L3 0 L-3 0 Z" class="north" />
        <text y="-14" text-anchor="middle">{{ rtl ? "צ" : "N" }}</text>
      </g>

      <path v-for="t in map.twigs" :key="`t${t.i}`" :d="t.d" class="twig" :class="{ done: solved[t.i] }" />
      <path :d="map.path" class="road" />
      <path :d="map.path" class="walked" :style="{ strokeDasharray: `${shown} ${map.total + 10}` }" />
      <path v-if="nextLeg && !walking" :d="nextLeg" class="next-leg" aria-hidden="true" />

      <g class="x-mark" aria-hidden="true" :transform="`translate(${map.chest.x} ${map.chest.y + 10})`">
        <path d="M-9 -6 L9 6 M9 -6 L-9 6" />
      </g>
      <g class="stop chest" :class="{ found }" :transform="`translate(${map.chest.x} ${map.chest.y - 6})`">
        <circle v-if="found" r="27" class="halo gold" />
        <text class="big" text-anchor="middle" dominant-baseline="central">{{ found ? "🏆" : "🧰" }}</text>
      </g>

      <g
        v-for="(p, i) in map.stops"
        :key="i"
        class="stop"
        :class="[stateOf(i), { warm: isWarm(i) }]"
        :transform="`translate(${p.x} ${p.y})`"
        :tabindex="stateOf(i) === 'wait' ? -1 : 0"
        :aria-label="titles[i] || labels[i] || String(i + 1)"
        @click="stateOf(i) !== 'wait' && emit('go', i)"
        @keydown.enter="stateOf(i) !== 'wait' && emit('go', i)"
      >
        <circle v-if="stateOf(i) === 'now'" :r="isWarm(i) ? 18 : 25" class="halo" />
        <circle :r="isWarm(i) ? 14 : 19" class="disc" />
        <text class="mark" text-anchor="middle" dominant-baseline="central" :direction="rtl ? 'rtl' : 'ltr'">{{ stateOf(i) === "done" ? "✓" : stateOf(i) === "now" ? icons[i] || labels[i] || i + 1 : labels[i] || i + 1 }}</text>
        <text v-if="!isWarm(i) && stateOf(i) !== 'wait' && nameOf(i)" class="name" y="33" text-anchor="middle" :direction="rtl ? 'rtl' : 'ltr'">{{ nameOf(i) }}</text>
      </g>

      <text
        v-if="!found && reached < map.mains.length"
        class="you"
        :class="{ walking }"
        aria-hidden="true"
        :x="walker.x"
        :y="walker.y - 31"
        text-anchor="middle"
      >👣</text>
    </svg>
  </nav>
</template>

<style scoped>
.trail {
  margin: 0 0 14px;
  padding: 2px;
  border-radius: 18px;
  background: var(--bg-surface);
  background-image: var(--texture, none);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink-primary) 8%, transparent);
}
svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
/* A thin inked frame, like the edge of a drawn map. */
.edge {
  fill: none;
  stroke: color-mix(in srgb, var(--ink-muted) 30%, transparent);
  stroke-width: 1;
}
.scenery path {
  fill: none;
  stroke: var(--ink-muted);
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.38;
}
.scenery .star {
  fill: color-mix(in srgb, var(--accent-highlight) 50%, transparent);
  stroke-width: 1;
}
.compass circle {
  fill: none;
  stroke: color-mix(in srgb, var(--ink-muted) 55%, transparent);
  stroke-width: 1.2;
}
.compass path {
  fill: none;
  stroke: var(--ink-muted);
  stroke-width: 1;
  stroke-linejoin: round;
}
.compass .north {
  fill: var(--accent-primary);
  stroke: none;
}
.compass text {
  font: 700 10px "Heebo", system-ui, sans-serif;
  fill: var(--ink-muted);
}
.road,
.walked {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* The trail ahead: pencilled in, dotted. */
.road {
  stroke: color-mix(in srgb, var(--ink-muted) 55%, transparent);
  stroke-width: 2.5;
  stroke-dasharray: 1 7;
}
/* The leg ahead: dotted in the trail's ink, the dots creeping onwards. */
.next-leg {
  fill: none;
  stroke: var(--accent-secondary);
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 0.1 9;
  animation: creep 1.6s linear infinite;
}
@keyframes creep {
  to {
    stroke-dashoffset: -9.1;
  }
}
/* The trail behind: inked. */
.walked {
  stroke: var(--accent-secondary);
  stroke-width: 4.5;
}
.x-mark path {
  fill: none;
  stroke: var(--accent-primary);
  stroke-width: 3.5;
  stroke-linecap: round;
}
/* A warm-up's twig: dashed off the trail, inked once it's solved. */
.twig {
  fill: none;
  stroke: color-mix(in srgb, var(--ink-muted) 50%, transparent);
  stroke-width: 2;
  stroke-dasharray: 3 5;
  stroke-linecap: round;
}
.twig.done {
  stroke: var(--accent-secondary);
  stroke-dasharray: none;
}
.warm .disc {
  stroke-dasharray: 3 3;
}
.warm.done .disc {
  stroke-dasharray: none;
}
.warm .mark {
  font-size: 12px;
}
.warm.done .mark,
.warm.now .mark {
  font-size: 14px;
}
.stop {
  cursor: pointer;
  outline: none;
}
.stop.wait,
.stop.chest {
  cursor: default;
}
.disc {
  fill: var(--bg-card);
  stroke: color-mix(in srgb, var(--ink-muted) 65%, transparent);
  stroke-width: 2;
}
.done .disc {
  fill: var(--accent-secondary);
  stroke: var(--accent-secondary);
}
.now .disc {
  fill: var(--accent-highlight);
  stroke: var(--ink-primary);
  stroke-width: 2;
}
.mark {
  font: 700 16px "Heebo", system-ui, sans-serif;
  fill: var(--ink-muted);
}
.done .mark {
  fill: #fff;
  font-size: 20px;
}
.now .mark {
  fill: var(--ink-primary);
  font-size: 19px;
}
/* Names sit on the paper: a halo of it keeps them clear of the lines below. */
.name {
  font: 600 10.5px "Heebo", system-ui, sans-serif;
  fill: var(--ink-primary);
  stroke: var(--bg-surface);
  stroke-width: 4;
  stroke-linejoin: round;
  paint-order: stroke;
}
.done .name {
  fill: var(--ink-muted);
}
.halo {
  fill: none;
  stroke: var(--accent-highlight);
  stroke-width: 3;
  transform-box: fill-box;
  transform-origin: center;
  animation: pulse 1.6s ease-out infinite;
}
.halo.gold {
  stroke: #e0a106;
}
.you {
  font-size: 15px;
  pointer-events: none;
  transform-box: fill-box;
  transform-origin: center;
  animation: hop 1.2s ease-in-out infinite;
}
.you.walking {
  animation-duration: 0.35s;
}
.big {
  font-size: 30px;
}
.chest.found .big {
  animation: pop 0.8s ease-out;
  transform-box: fill-box;
  transform-origin: center;
}
.stop:focus-visible .disc {
  stroke: var(--accent-primary);
  stroke-width: 4;
}
@keyframes pulse {
  from {
    opacity: 0.9;
    transform: scale(0.8);
  }
  to {
    opacity: 0;
    transform: scale(1.35);
  }
}
@keyframes hop {
  50% {
    transform: translateY(-4px);
  }
}
@keyframes pop {
  0% {
    transform: scale(0.3) rotate(-20deg);
  }
  70% {
    transform: scale(1.25) rotate(8deg);
  }
  100% {
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .halo,
  .you,
  .next-leg,
  .chest.found .big {
    animation: none;
  }
}
</style>
