<script setup>
// A compass rose with an arrow along a bearing. Sized in mm; drawn in its
// own left-to-right coordinates so an RTL page doesn't flip the labels.
import { computed } from "vue";

const props = defineProps({
  size: { type: Number, required: true }, // mm
  bearing: { type: Number, required: true }, // degrees clockwise from north
  labels: { type: Object, default: () => ({ N: "N", E: "E", S: "S", W: "W" }) },
  showArc: { type: Boolean, default: true },
});

const at = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return { x: r * Math.sin(a), y: -r * Math.cos(a) };
};

const ticks = computed(() => {
  const list = [];
  for (let d = 0; d < 360; d += 5) {
    const len = d % 90 === 0 ? 0 : d % 30 === 0 ? 6 : d % 10 === 0 ? 4 : 2.2;
    if (!len) continue;
    const a = at(d, 47);
    const b = at(d, 47 - len);
    list.push({ d, x1: a.x, y1: a.y, x2: b.x, y2: b.y, w: d % 10 === 0 ? 0.7 : 0.4 });
  }
  return list;
});

const numbers = computed(() =>
  [30, 60, 120, 150, 210, 240, 300, 330].map((d) => ({ d, ...at(d, 36.5) })),
);

const cardinals = computed(() =>
  [
    ["N", 0],
    ["E", 90],
    ["S", 180],
    ["W", 270],
  ].map(([k, d]) => ({ k, text: props.labels[k], ...at(d, 37.5) })),
);

const arrow = computed(() => {
  const tip = at(props.bearing, 31);
  const base = at(props.bearing, 20);
  const left = at(props.bearing - 90, 4.2);
  const right = at(props.bearing + 90, 4.2);
  return {
    tip,
    tail: at(props.bearing + 180, 8),
    head: `${tip.x},${tip.y} ${base.x + left.x},${base.y + left.y} ${base.x + right.x},${base.y + right.y}`,
  };
});

// The swept angle from north to the bearing, the shorter way round.
const arc = computed(() => {
  const b = props.bearing;
  if (b < 1 || b > 359) return "";
  const r = 15;
  const end = at(b, r);
  const large = b > 180 ? 1 : 0;
  return `M 0 ${-r} A ${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`;
});
</script>

<template>
  <svg
    class="rose" viewBox="-50 -50 100 100"
    :style="{ width: `${size}mm`, height: `${size}mm`, direction: 'ltr' }"
  >
    <circle r="47" fill="none" stroke="#222" stroke-width="1.2" />
    <circle r="1.6" fill="#222" />
    <line v-for="t in ticks" :key="t.d" :x1="t.x1" :y1="t.y1" :x2="t.x2" :y2="t.y2" stroke="#222" :stroke-width="t.w" />
    <!-- North pointer -->
    <polygon points="0,-47 -3.2,-40 3.2,-40" fill="#222" />
    <text
      v-for="c in cardinals" :key="c.k" :x="c.x" :y="c.y"
      text-anchor="middle" dominant-baseline="central" font-size="8" font-weight="700" font-family="Heebo, Arial, sans-serif"
    >{{ c.text }}</text>
    <text
      v-for="n in numbers" :key="n.d" :x="n.x" :y="n.y"
      text-anchor="middle" dominant-baseline="central" font-size="4.6" fill="#444" font-family="Heebo, Arial, sans-serif"
    >{{ n.d }}</text>
    <path v-if="showArc && arc" :d="arc" fill="none" stroke="#888" stroke-width="0.8" stroke-dasharray="1.6 1.2" />
    <line :x1="arrow.tail.x" :y1="arrow.tail.y" :x2="arrow.tip.x" :y2="arrow.tip.y" stroke="#111" stroke-width="2.4" stroke-linecap="round" />
    <polygon :points="arrow.head" fill="#111" />
  </svg>
</template>

<style scoped>
.rose {
  display: block;
  flex-shrink: 0;
}
</style>
