<script setup>
// A row of characters in the regular font, each showing only some random
// fragments of itself (polygons in the character's unit box). Used for the
// overlay slider with real letters: the card shows some fragments, the
// transparency the rest, so only the right position completes the letters.
import { computed } from "vue";

const props = defineProps({
  places: { type: Array, required: true }, // [{ char, pieces: [[[x, y], ...], ...] }]; null pieces = whole
  fontMm: { type: Number, required: true },
  pitch: { type: Number, required: true }, // mm between place centres
  pad: { type: Number, default: 5 },
  vpad: { type: Number, default: 4 },
  vpadBottom: { type: Number, default: null }, // defaults to vpad
  rtl: { type: Boolean, default: false },
  numbers: { type: Boolean, default: false },
  edge: { type: Boolean, default: true },
});

// The cuts run through the letters' core, where the ink is, so every
// fragment carries some of the letter: a box around the body of the letters,
// in font sizes. Points on its border are pushed out by BLEED, so the outer
// fragments also take whatever sticks out (wide letters, ascenders, ק ך ן).
const BOX_H = 1.05; // the whole row, from above the tallest to below the descenders
const BASELINE = 0.76;
const CORE_W = 0.5;
const CORE_TOP = BASELINE - 0.62;
const CORE_H = 0.62;
const BLEED = 0.5;
const out = (v) => (v <= 1e-9 ? -BLEED : v >= 1 - 1e-9 ? BLEED : 0);

const numH = computed(() => (props.numbers ? 5 : 0));
const width = computed(() => props.places.length * props.pitch + 2 * props.pad);
const height = computed(() => props.vpad + BOX_H * props.fontMm + (props.vpadBottom ?? props.vpad) + numH.value);
const uid = Math.random().toString(36).slice(2, 8);

const centerX = (i) => {
  const x = props.pad + (i + 0.5) * props.pitch;
  return props.rtl ? width.value - x : x;
};

const drawn = computed(() =>
  props.places.map((p, i) => {
    const F = props.fontMm;
    const x0 = centerX(i) - (CORE_W / 2) * F;
    const y0 = props.vpad + CORE_TOP * F;
    const polys = p.pieces?.map((poly) =>
      poly
        .map(([x, y]) => `${(x0 + (x * CORE_W + out(x)) * F).toFixed(3)},${(y0 + (y * CORE_H + out(y)) * F).toFixed(3)}`)
        .join(" "),
    );
    return { char: p.char, x: centerX(i), y: props.vpad + BASELINE * F, polys, id: `frag-${uid}-${i}` };
  }),
);

defineExpose({ width, height });
</script>

<template>
  <svg class="frag-row" :width="`${width}mm`" :height="`${height}mm`" :viewBox="`0 0 ${width} ${height}`">
    <defs>
      <template v-for="d in drawn" :key="d.id">
        <clipPath v-if="d.polys" :id="d.id">
          <polygon v-for="(pts, j) in d.polys" :key="j" :points="pts" />
        </clipPath>
      </template>
    </defs>
    <rect v-if="edge" x="0" y="0" :width="width" :height="height" class="edge" />
    <template v-for="d in drawn" :key="'c' + d.id">
      <text
        v-if="d.char !== ' ' && (!d.polys || d.polys.length)"
        :x="d.x" :y="d.y" :font-size="fontMm" text-anchor="middle" class="ch"
        :clip-path="d.polys ? `url(#${d.id})` : undefined"
      >{{ d.char }}</text>
    </template>
    <template v-if="numbers">
      <text v-for="(d, i) in drawn" :key="'n' + i" :x="d.x" :y="height - 1.5" class="num">{{ i + 1 }}</text>
    </template>
  </svg>
</template>

<style scoped>
.frag-row {
  display: block;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.3;
}
.ch {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #000;
}
.num {
  font-size: 3px;
  text-anchor: middle;
  font-family: "Heebo", Arial, sans-serif;
  fill: #444;
}
</style>
