<script setup>
// A block of letters on a fixed grid (one cell per character), drawn in mm so
// the fold lines fall exactly between cells. Rows are given left to right.
import { computed } from "vue";

const props = defineProps({
  rows: { type: Array, required: true }, // [[{ ch, shade, strong }]]
  cw: { type: Number, required: true }, // cell width, mm
  lh: { type: Number, required: true }, // line height, mm
  fontMm: { type: Number, required: true },
  width: { type: Number, required: true }, // drawing width, mm (the block is centred)
  scale: { type: Number, default: 1 },
  pad: { type: Number, default: 0 }, // room above and below for the fold labels, mm
  folds: { type: Array, default: () => [] }, // [{ at: cell index, label, dir: 1 | -1 }]
  seam: { type: Number, default: -1 }, // a solid line between cells (the folded join)
  weight: { type: [Number, String], default: 500 },
  font: { type: String, default: "'Heebo', Arial, sans-serif" },
});

const cols = computed(() => Math.max(0, ...props.rows.map((r) => r.length)));
const x0 = computed(() => (props.width / props.scale - cols.value * props.cw) / 2);
const blockH = computed(() => props.rows.length * props.lh);
const height = computed(() => blockH.value + 2 * props.pad);
const xAt = (i) => x0.value + i * props.cw;
const r = computed(() => Math.min(3.2, props.pad * 0.36));
</script>

<template>
  <svg
    :width="`${width}mm`" :height="`${height * scale}mm`"
    :viewBox="`0 0 ${width / scale} ${height}`"
    style="direction: ltr; display: block"
  >
    <g :transform="`translate(0 ${pad})`">
      <template v-for="(row, ri) in rows" :key="ri">
        <template v-for="(c, ci) in row" :key="ci">
          <rect v-if="c.shade" :x="xAt(ci)" :y="ri * lh" :width="cw" :height="lh" fill="#dbe4f5" />
          <text
            v-if="c.ch.trim()"
            :x="xAt(ci) + cw / 2" :y="ri * lh + lh * 0.7"
            text-anchor="middle" :font-size="fontMm" :font-weight="c.strong ? 700 : weight"
            :fill="c.strong ? '#1d4ed8' : '#111'"
            :font-family="font"
          >{{ c.ch }}</text>
        </template>
      </template>
      <line v-if="seam >= 0" :x1="xAt(seam)" :x2="xAt(seam)" :y1="-1" :y2="blockH + 1" stroke="#c2410c" stroke-width="0.4" />
    </g>
    <g v-for="(f, i) in folds" :key="'f' + i">
      <line :x1="xAt(f.at)" :x2="xAt(f.at)" :y1="r * 2 + 0.5" :y2="height - r * 2 - 0.5" stroke="#555" stroke-width="0.3" stroke-dasharray="2 1.4" />
      <circle :cx="xAt(f.at)" :cy="r" :r="r - 0.2" fill="#fff" stroke="#111" stroke-width="0.35" />
      <circle :cx="xAt(f.at)" :cy="height - r" :r="r - 0.2" fill="#fff" stroke="#111" stroke-width="0.35" />
      <text :x="xAt(f.at)" :y="r + r * 0.42" text-anchor="middle" :font-size="r * 1.25" font-weight="700" font-family="Heebo, Arial, sans-serif">{{ f.label }}</text>
      <text :x="xAt(f.at)" :y="height - r + r * 0.42" text-anchor="middle" :font-size="r * 1.25" font-weight="700" font-family="Heebo, Arial, sans-serif">{{ f.label }}</text>
      <!-- An arrow towards the other line -->
      <g :transform="`translate(${xAt(f.at) + f.dir * (r + 1)} ${r}) scale(${f.dir} 1)`">
        <line x1="0" y1="0" :x2="r * 2.6" y2="0" stroke="#111" stroke-width="0.4" />
        <path :d="`M ${r * 2.6} 0 l -${r * 0.8} -${r * 0.5} v ${r} z`" fill="#111" />
      </g>
    </g>
  </svg>
</template>
