<script setup>
// A cube's net to cut out: faces with their (turned) pieces of the message,
// fold lines dashed, cut lines solid and grey glue flaps.
import { computed } from "vue";
import { NET_MARGIN as MARGIN } from "./cube.js";

const props = defineProps({
  plan: { type: Object, required: true },
  cell: { type: Number, required: true }, // mm
  dir: { type: String, default: "ltr" },
  glue: { type: String, default: "" },
  numbers: { type: Boolean, default: false }, // the answer key: reading order
});

const box = computed(() => {
  const cols = Math.max(...props.plan.net.map(([c]) => c)) + 1;
  const rows = Math.max(...props.plan.net.map(([, r]) => r)) + 1;
  return { cols, rows, w: (cols + 2 * MARGIN) * props.cell, h: (rows + 2 * MARGIN) * props.cell };
});
const at = (c, r) => [(c + MARGIN) * props.cell, (r + MARGIN) * props.cell];
const has = computed(() => new Set(props.plan.net.map(([c, r]) => `${c},${r}`)));

const SIDES = {
  top: { a: [0, 0], b: [1, 0], out: [0, -1] },
  right: { a: [1, 0], b: [1, 1], out: [1, 0] },
  bottom: { a: [1, 1], b: [0, 1], out: [0, 1] },
  left: { a: [0, 1], b: [0, 0], out: [-1, 0] },
};

// Every edge once: folds between faces and under flaps are dashed, the rest cut.
const edges = computed(() => {
  const flapped = new Set(props.plan.pairs.map((p) => `${p.flap.i}:${p.flap.side}`));
  const out = [];
  props.plan.net.forEach(([c, r], i) => {
    for (const [side, s] of Object.entries(SIDES)) {
      const shared = has.value.has(`${c + s.out[0]},${r + s.out[1]}`);
      if (shared && (side === "left" || side === "top")) continue; // drawn by the other face
      const [x0, y0] = at(c + s.a[0], r + s.a[1]);
      const [x1, y1] = at(c + s.b[0], r + s.b[1]);
      out.push({ x0, y0, x1, y1, fold: shared || flapped.has(`${i}:${side}`) });
    }
  });
  return out;
});

const flaps = computed(() =>
  props.plan.pairs.map(({ flap }) => {
    const [c, r] = props.plan.net[flap.i];
    const s = SIDES[flap.side];
    const d = 0.24;
    const inset = 0.22;
    const lerp = (t) => [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
    const pts = [lerp(0), lerp(1), lerp(1 - inset).map((v, k) => v + s.out[k] * d), lerp(inset).map((v, k) => v + s.out[k] * d)];
    const mid = lerp(0.5).map((v, k) => v + s.out[k] * d * 0.5);
    const angle = { top: 0, bottom: 0, left: -90, right: 90 }[flap.side];
    return { points: pts.map(([u, v]) => at(c + u, r + v).join(",")).join(" "), text: at(c + mid[0], r + mid[1]), angle };
  }),
);

const faces = computed(() =>
  props.plan.net.map(([c, r], i) => {
    const f = props.plan.faces[i];
    const [x, y] = at(c + 0.5, r + 0.5);
    const len = Math.max(1, [...f.text].length);
    const size = (props.cell * 0.62) / Math.max(1, len * 0.62);
    return { ...f, x, y, size: Math.min(props.cell * 0.62, size) };
  }),
);
</script>

<template>
  <svg :width="`${box.w}mm`" :height="`${box.h}mm`" :viewBox="`0 0 ${box.w} ${box.h}`" class="net">
    <g v-for="(f, i) in flaps" :key="`f${i}`">
      <polygon :points="f.points" class="flap" />
      <text v-if="glue" :transform="`translate(${f.text[0]} ${f.text[1]}) rotate(${f.angle})`" :font-size="cell * 0.09" class="glue">{{ glue }}</text>
    </g>
    <line v-for="(e, i) in edges" :key="`e${i}`" :x1="e.x0" :y1="e.y0" :x2="e.x1" :y2="e.y1" :class="e.fold ? 'fold' : 'cut'" />
    <g v-for="(f, i) in faces" :key="`t${i}`" :transform="`translate(${f.x} ${f.y}) rotate(${f.turn})`">
      <text :font-size="f.size" :direction="dir" class="piece" dominant-baseline="central">{{ f.text }}</text>
      <text v-if="f.star" :y="cell * 0.36" :font-size="cell * 0.14" class="star" dominant-baseline="central">★</text>
    </g>
    <template v-for="(f, i) in faces" :key="`n${i}`">
      <text v-if="numbers && f.order" :x="f.x - cell * 0.36" :y="f.y - cell * 0.36" :font-size="cell * 0.14" class="order" dominant-baseline="central">{{ f.order }}</text>
    </template>
  </svg>
</template>

<style scoped>
.net {
  display: block;
}
.cut {
  stroke: #000;
  stroke-width: 0.4;
}
.fold {
  stroke: #555;
  stroke-width: 0.3;
  stroke-dasharray: 2 1.5;
}
.flap {
  fill: #e4e4e4;
  stroke: #000;
  stroke-width: 0.4;
}
.glue {
  text-anchor: middle;
  dominant-baseline: central;
  fill: #777;
  font-family: "Heebo", Arial, sans-serif;
}
.piece {
  text-anchor: middle;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #000;
}
.star {
  text-anchor: middle;
  fill: #000;
}
.order {
  text-anchor: middle;
  fill: #b3360f;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
}
</style>
