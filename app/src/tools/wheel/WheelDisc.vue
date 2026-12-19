<script setup>
// One disc of the cipher wheel, drawn at true size. The letters sit in a ring
// at the rim (ringOuter..ringInner), upright when the letter is at the top.
import { computed } from "vue";

const props = defineProps({
  diameter: { type: Number, required: true }, // mm
  ring: { type: Number, required: true }, // ring width in mm
  letters: { type: Array, required: true },
  clockwise: { type: Boolean, default: true },
  label: { type: String, default: "" },
  shade: { type: Boolean, default: false },
});

const R = computed(() => props.diameter / 2);
const step = computed(() => 360 / props.letters.length);
const rText = computed(() => R.value - props.ring / 2);
const fontMm = computed(() => {
  const arc = (2 * Math.PI * rText.value) / props.letters.length;
  return Math.min(props.ring * 0.55, arc * 0.62);
});
const angle = (i) => (props.clockwise ? 1 : -1) * i * step.value;
const pol = (a, r) => {
  const rad = (a * Math.PI) / 180;
  return [r * Math.sin(rad), -r * Math.cos(rad)];
};
const separators = computed(() =>
  props.letters.map((_, i) => {
    const a = angle(i + 0.5);
    const [x1, y1] = pol(a, R.value - props.ring);
    const [x2, y2] = pol(a, R.value);
    return { x1, y1, x2, y2 };
  }),
);
</script>

<template>
  <svg
    class="disc"
    :width="`${diameter}mm`"
    :height="`${diameter}mm`"
    :viewBox="`${-R - 0.5} ${-R - 0.5} ${diameter + 1} ${diameter + 1}`"
  >
    <circle :r="R" class="cut" :class="{ shade }" />
    <circle :r="R - ring" class="ring-line" />
    <line v-for="(l, i) in separators" :key="'s' + i" v-bind="l" class="sep" />
    <g v-for="(ch, i) in letters" :key="i" :transform="`rotate(${angle(i)})`">
      <text
        x="0"
        :y="-rText"
        :font-size="fontMm"
        text-anchor="middle"
        dominant-baseline="central"
        class="letter"
      >{{ ch }}</text>
    </g>
    <!-- pin hole -->
    <circle r="1.2" class="pin" />
    <line x1="-4" y1="0" x2="4" y2="0" class="pin" />
    <line x1="0" y1="-4" x2="0" y2="4" class="pin" />
    <text v-if="label" x="0" :y="R * 0.35" :font-size="Math.min(5, R * 0.09)" text-anchor="middle" class="label">
      {{ label }}
    </text>
  </svg>
</template>

<style scoped>
.disc {
  display: block;
  overflow: visible;
}
.cut {
  fill: #fff;
  stroke: #000;
  stroke-width: 0.35;
}
.cut.shade {
  fill: #f3ece4;
}
.ring-line {
  fill: none;
  stroke: #000;
  stroke-width: 0.25;
}
.sep {
  stroke: #000;
  stroke-width: 0.2;
}
.letter {
  font-family: "Frank Ruhl Libre", "David", serif;
  font-weight: 700;
  fill: #000;
}
.pin {
  fill: none;
  stroke: #000;
  stroke-width: 0.25;
}
.label {
  font-family: "Frank Ruhl Libre", "David", serif;
  fill: #555;
}
</style>
