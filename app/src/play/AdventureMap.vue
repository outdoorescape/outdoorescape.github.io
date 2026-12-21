<script setup>
// The game as a trail: a stop for each station and the treasure at the end.
// Solved stops are ticked, the one being solved glows, the rest wait locked.
// Tapping a stop that's open or solved goes to its card.
import { computed } from "vue";
import { mapLayout } from "./mapLayout.js";

const props = defineProps({
  n: { type: Number, required: true },
  solved: { type: Array, required: true }, // per station: solved?
  open: { type: Array, required: true }, // per station: open?
  icons: { type: Array, default: () => [] },
  rtl: { type: Boolean, default: false },
  found: { type: Boolean, default: false }, // the treasure is found
  label: { type: String, default: "" },
});
const emit = defineEmits(["go"]);

const map = computed(() => mapLayout(props.n, { rtl: props.rtl, perRow: props.n + 1 <= 5 ? props.n + 1 : 4 }));
// The trail walked so far: up to the last solved stop.
const reached = computed(() => {
  let k = 0;
  while (k < props.n && props.solved[k]) k++;
  return k;
});
const walked = computed(() => (props.found ? 1 : reached.value / props.n));
const stateOf = (i) => (props.solved[i] ? "done" : props.open[i] ? "now" : "wait");
</script>

<template>
  <nav class="trail" :aria-label="label">
    <svg :viewBox="`0 0 ${map.width} ${map.height}`" role="img" :aria-label="label">
      <path :d="map.path" class="road" pathLength="1" />
      <path :d="map.path" class="walked" pathLength="1" :style="{ strokeDasharray: `${walked} 1` }" />
      <g
        v-for="(p, i) in map.stops.slice(0, n)"
        :key="i"
        class="stop"
        :class="stateOf(i)"
        :transform="`translate(${p.x} ${p.y})`"
        :tabindex="stateOf(i) === 'wait' ? -1 : 0"
        @click="stateOf(i) !== 'wait' && emit('go', i)"
        @keydown.enter="stateOf(i) !== 'wait' && emit('go', i)"
      >
        <circle v-if="stateOf(i) === 'now'" r="25" class="halo" />
        <circle r="19" class="disc" />
        <text class="mark" text-anchor="middle" dominant-baseline="central">{{ stateOf(i) === "done" ? "✓" : stateOf(i) === "now" ? icons[i] || i + 1 : i + 1 }}</text>
        <text v-if="stateOf(i) === 'now'" class="you" y="-30" text-anchor="middle">👣</text>
      </g>
      <g class="stop chest" :class="{ found }" :transform="`translate(${map.stops[n].x} ${map.stops[n].y})`">
        <circle v-if="found" r="27" class="halo gold" />
        <text class="big" text-anchor="middle" dominant-baseline="central">{{ found ? "🏆" : "🧰" }}</text>
      </g>
    </svg>
  </nav>
</template>

<style scoped>
.trail {
  margin: 0 0 14px;
  padding: 6px 4px;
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
.road,
.walked {
  fill: none;
  stroke-linecap: round;
}
.road {
  stroke: color-mix(in srgb, var(--ink-muted) 45%, transparent);
  stroke-width: 4;
  stroke-dasharray: 0.012 0.018;
}
.walked {
  stroke: var(--accent-secondary);
  stroke-width: 6;
  transition: stroke-dasharray 1.2s ease;
}
.stop {
  cursor: pointer;
  outline: none;
}
.stop.wait {
  cursor: default;
}
.disc {
  fill: var(--bg-card);
  stroke: color-mix(in srgb, var(--ink-muted) 60%, transparent);
  stroke-width: 2.5;
}
.done .disc {
  fill: var(--accent-secondary);
  stroke: var(--accent-secondary);
}
.now .disc {
  fill: var(--accent-highlight);
  stroke: var(--bg-card);
  stroke-width: 3;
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
  animation: hop 1.2s ease-in-out infinite;
}
.big {
  font-size: 32px;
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
  .chest.found .big {
    animation: none;
  }
  .walked {
    transition: none;
  }
}
</style>
