<script setup>
// One clue card for the players: the time, a little top-down picture (you,
// your shadow pointing up the page, the sun behind you and the way to walk),
// and the wording.
import { computed } from "vue";
import "./messages.js";
import { tIn } from "../../i18n.js";
import { formatTime } from "./solar.js";

const props = defineProps({
  clue: { type: Object, required: true },
  w: { type: Number, required: true }, // mm
  h: { type: Number, required: true }, // mm
  pt: { type: Number, required: true },
  opts: { type: Object, required: true },
  code: { type: String, default: "he" },
});

const T = (key, params) => tIn(props.code, key, params);
const ins = computed(() => props.clue.instruction);
const wording = computed(() => {
  const text = T(`sun.sheet.${ins.value.kind}`, ins.value);
  return props.code === "en" ? text[0].toUpperCase() + text.slice(1) : text;
});
const picSize = computed(() => Math.min(props.w * 0.8, props.h * 0.48));

// Picture geometry (viewBox -50..50, the walker at the centre, shadow up).
const at = (a, r, cy = 0) => ({ x: r * Math.sin((a * Math.PI) / 180), y: cy - r * Math.cos((a * Math.PI) / 180) });
const shadowLen = computed(() => {
  const alt = Math.max(1, props.clue.altitude);
  return Math.max(9, Math.min(34, 13 / Math.tan((alt * Math.PI) / 180)));
});
const shadowPath = computed(() => {
  const L = shadowLen.value;
  return `M -3.2 0 L -2.4 ${-L + 2} L 2.4 ${-L + 2} L 3.2 0 Z`;
});
const arrow = computed(() => {
  const a = ins.value.rel;
  const tip = at(a, 34);
  const base = at(a, 26);
  const l = at(a - 90, 4);
  const r = at(a + 90, 4);
  return { tail: at(a, 6), tip, head: `${tip.x},${tip.y} ${base.x + l.x},${base.y + l.y} ${base.x + r.x},${base.y + r.y}` };
});
// The turn, drawn from the shadow (or from the sun) to the arrow, with its angle.
const arc = computed(() => {
  const k = ins.value.kind;
  if (k !== "shadow-turn" && k !== "sun-turn") return null;
  const from = k === "shadow-turn" ? 0 : 180;
  const sweep = k === "shadow-turn" ? ins.value.rel : ins.value.rel - 180 + (ins.value.rel < 0 ? 360 : 0);
  const r = 15;
  const a = at(from, r);
  const b = at(from + sweep, r);
  const mid = at(from + sweep / 2, r + 8);
  return { d: `M ${a.x} ${a.y} A ${r} ${r} 0 0 ${sweep > 0 ? 1 : 0} ${b.x} ${b.y}`, label: `${ins.value.angle}°`, lx: mid.x, ly: mid.y };
});
const rays = Array.from({ length: 8 }, (_, i) => {
  const a = at(i * 45, 6.2, 42);
  const b = at(i * 45, 8.6, 42);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
});
</script>

<template>
  <div class="card" :style="{ width: `${w}mm`, height: `${h}mm`, fontSize: `${pt}pt` }">
    <div class="head">
      <span class="kicker">{{ opts.title || T("sun.sheet.title") }} · {{ T("sun.sheet.clue", { n: clue.n }) }}</span>
    </div>
    <div class="time">{{ T("sun.sheet.at", { time: "" }) }}<bdi>{{ clue.timeText }}</bdi></div>

    <svg v-if="opts.showPicture" :data-fig="`sun-${clue.n}`" viewBox="-50 -50 100 100" :style="{ width: `${picSize}mm`, height: `${picSize}mm`, direction: 'ltr' }">
      <path :d="shadowPath" fill="#9a9a9a" />
      <circle :cx="0" :cy="-shadowLen" r="3.6" fill="#9a9a9a" />
      <text
        :x="ins.rel > 0 ? -6 : 6" :y="-shadowLen / 2" :text-anchor="ins.rel > 0 ? 'end' : 'start'"
        font-size="5.5" fill="#666" font-family="Heebo, Arial, sans-serif" dominant-baseline="central"
      >{{ T("sun.sheet.shadow") }}</text>
      <circle cx="0" cy="42" r="4.6" fill="#fff" stroke="#111" stroke-width="1.1" />
      <line v-for="(r, i) in rays" :key="i" :x1="r.x1" :y1="r.y1" :x2="r.x2" :y2="r.y2" stroke="#111" stroke-width="1" stroke-linecap="round" />
      <path v-if="arc" :d="arc.d" fill="none" stroke="#555" stroke-width="0.9" stroke-dasharray="1.8 1.3" />
      <line :x1="arrow.tail.x" :y1="arrow.tail.y" :x2="arrow.tip.x" :y2="arrow.tip.y" stroke="#fff" stroke-width="5" stroke-linecap="round" />
      <polygon :points="arrow.head" fill="#fff" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" />
      <line :x1="arrow.tail.x" :y1="arrow.tail.y" :x2="arrow.tip.x" :y2="arrow.tip.y" stroke="#111" stroke-width="2.6" stroke-linecap="round" />
      <polygon :points="arrow.head" fill="#111" />
      <text v-if="arc" :x="arc.lx" :y="arc.ly" font-size="6" font-weight="700" text-anchor="middle" dominant-baseline="central" font-family="Heebo, Arial, sans-serif" stroke="#fff" stroke-width="2.2" paint-order="stroke">{{ arc.label }}</text>
      <!-- The walker, seen from above: shoulders and head. -->
      <ellipse cx="0" cy="0" rx="5" ry="2.6" fill="#111" />
      <circle cx="0" cy="0" r="2.3" fill="#fff" stroke="#111" stroke-width="1" />
    </svg>

    <p class="words">{{ wording }}</p>
    <p v-if="(opts.showSteps && Number.isFinite(clue.steps)) || (opts.showMetres && Number.isFinite(clue.distance))" class="dist">
      <span v-if="opts.showSteps && Number.isFinite(clue.steps)">{{ T("sun.sheet.steps", { n: clue.steps }) }}</span>
      <span v-if="opts.showMetres && Number.isFinite(clue.distance)" :class="{ sub: opts.showSteps }">{{ T("sun.sheet.metres", { m: Math.round(clue.distance) }) }}</span>
    </p>
    <p v-if="clue.notes" class="notes">{{ clue.notes }}</p>
    <p v-if="opts.showWindow && clue.window" class="window">
      {{ T("sun.sheet.window", { from: "\u2066" + formatTime(clue.window.start) + "\u2069", to: "\u2066" + formatTime(clue.window.end) + "\u2069" }) }}
    </p>
  </div>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45em;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  overflow: hidden;
}
.head {
  align-self: stretch;
  text-align: start;
  border-bottom: 1pt solid #222;
  padding-bottom: 0.25em;
}
.kicker {
  font-size: 0.8em;
  color: #555;
}
.time {
  font-size: 2.1em;
  font-weight: 700;
  font-family: "Heebo", Arial, sans-serif;
}
p {
  margin: 0;
}
.words {
  font-size: 1.35em;
  font-weight: 700;
  line-height: 1.3;
  max-width: 95%;
}
.dist {
  font-size: 1.5em;
  font-weight: 700;
}
.dist .sub {
  font-size: 0.65em;
  font-weight: 400;
  margin-inline-start: 0.5em;
  color: #444;
}
.notes {
  font-size: 1em;
  line-height: 1.35;
}
.window {
  margin-top: auto;
  font-size: 0.8em;
  color: #555;
}
</style>
