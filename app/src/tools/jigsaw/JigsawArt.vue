<script setup>
// The puzzle's picture: the message or the image, the cut lines over it and,
// when asked, each piece's label in a small circle by its corner.
// Lengths in mm; `scale` draws it smaller (for the answer key).
import { computed } from "vue";

const props = defineProps({
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  plan: { type: Object, required: true },
  lines: { type: Array, default: () => [] }, // message lines, already fitted
  textBox: { type: Object, default: null }, // { y, h }: the band the message is centred in; null = all
  halo: { type: Boolean, default: false },
  angle: { type: Number, default: 0 }, // degrees, clockwise, about the message's centre // white outline, to read the message over a picture
  fontMm: { type: Number, default: 10 },
  rtl: { type: Boolean, default: false },
  image: { type: String, default: "" },
  labels: { type: String, default: "none" }, // none | small | big
  cutStyle: { type: String, default: "solid" }, // solid | light
  scale: { type: Number, default: 1 },
  mirror: { type: Boolean, default: false }, // the back of the sheet: left and right swapped
});

const LINE_H = 1.25;
const textCenter = computed(() => {
  const box = props.textBox || { y: 0, h: props.height };
  return `${props.width / 2},${box.y + box.h / 2}`;
});
const textY = computed(() => {
  const block = props.lines.length * LINE_H * props.fontMm;
  const box = props.textBox || { y: 0, h: props.height };
  const top = box.y + (box.h - block) / 2;
  // Baselines: about 0.8 of each line down, nudged for the font's tall caps.
  return props.lines.map((_, i) => top + (i + 0.82) * LINE_H * props.fontMm);
});
// Pieces as seen from this side of the sheet.
const pieces = computed(() =>
  props.mirror ? props.plan.pieces.map((p) => ({ ...p, x: props.width - p.x - p.w })) : props.plan.pieces,
);
const labelR = computed(() => Math.min(props.plan.pieceW, props.plan.pieceH) * 0.09);
</script>

<template>
  <svg
    class="jigsaw-art"
    :width="`${width * scale}mm`"
    :height="`${height * scale}mm`"
    :viewBox="`0 0 ${width} ${height}`"
  >
    <image v-if="image" :href="image" x="0" y="0" :width="width" :height="height" preserveAspectRatio="xMidYMid slice" />
    <g :transform="angle ? `rotate(${angle},${textCenter})` : undefined">
    <text
      v-for="(line, i) in lines"
      :key="i"
      :x="width / 2"
      :y="textY[i]"
      :font-size="fontMm"
      :direction="rtl ? 'rtl' : 'ltr'"
      text-anchor="middle"
      :class="['msg', { halo }]"
      :stroke-width="halo ? fontMm * 0.05 : undefined"
    >{{ line }}</text>
    </g>

    <g :class="['cuts', cutStyle]" :transform="mirror ? `translate(${width},0) scale(-1,1)` : undefined">
      <rect x="0" y="0" :width="width" :height="height" />
      <path :d="plan.cuts" />
    </g>

    <template v-if="labels !== 'none'">
      <g v-for="p in pieces" :key="p.label" class="label">
        <template v-if="labels === 'small'">
          <circle :cx="p.x + labelR * 1.8" :cy="p.y + labelR * 1.8" :r="labelR" />
          <text :x="p.x + labelR * 1.8" :y="p.y + labelR * 2.15" :font-size="labelR * 1.1">{{ p.label }}</text>
        </template>
        <text v-else class="big" :x="p.x + p.w / 2" :y="p.y + p.h / 2 + labelR * 1.2" :font-size="labelR * 3.5">
          {{ p.label }}
        </text>
      </g>
    </template>
  </svg>
</template>

<style scoped>
.jigsaw-art {
  display: block;
  overflow: visible; /* the outer cut line sits on the edge */
}
.msg {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #000;
}
.msg.halo {
  stroke: #fff;
  stroke-linejoin: round;
  paint-order: stroke;
}
.cuts {
  fill: none;
  stroke: #000;
  stroke-width: 0.35;
  stroke-linejoin: round;
}
.cuts.light {
  stroke: #999;
  stroke-width: 0.25;
}
.label circle {
  fill: #fff;
  stroke: #666;
  stroke-width: 0.25;
}
.label text {
  font-family: "Heebo", Arial, sans-serif;
  text-anchor: middle;
  fill: #444;
}
.label text.big {
  font-weight: bold;
  fill: #222;
}
</style>
