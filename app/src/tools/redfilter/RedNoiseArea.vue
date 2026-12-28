<script setup>
// A rectangle (mm) with text in blue under red noise. With `filtered`, the
// screen shows roughly what red cellophane shows: only the red channel.
import { computed } from "vue";
import { makeNoise } from "./redfilter.js";
import { fitMessage } from "../../print/fitText.js";

const props = defineProps({
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  text: { type: String, required: true },
  color: { type: String, required: true },
  rtl: { type: Boolean, default: true },
  lang: { type: String, default: "" }, // the noise letters' alphabet (left out: from rtl)
  density: { type: String, default: "medium" },
  kinds: { type: String, default: "both" },
  seed: { type: Number, default: 1 },
  filtered: { type: Boolean, default: false },
  fontPt: { type: Number, default: 0 }, // 0: fit the area
});

const fit = computed(() => {
  const auto = fitMessage(props.text, props.width * 0.92, props.height * 0.92);
  if (!props.fontPt) return auto;
  return { ...fitMessage(props.text, props.width * 0.92, 1e6), size: props.fontPt * 0.3528 };
});

const noise = computed(() =>
  makeNoise({
    width: props.width,
    height: props.height,
    density: props.density,
    kinds: props.kinds,
    rtl: props.rtl,
    lang: props.lang,
    seed: props.seed,
    letterSize: Math.max(6, fit.value.size * 0.8),
  }),
);

const lineY = (i) => {
  const lh = fit.value.size * 1.25;
  return props.height / 2 - ((fit.value.lines.length - 1) * lh) / 2 + i * lh;
};
const filterId = `redview-${Math.random().toString(36).slice(2, 8)}`;
</script>

<template>
  <svg
    class="red-area"
    :width="`${width}mm`"
    :height="`${height}mm`"
    :viewBox="`0 0 ${width} ${height}`"
    :style="filtered ? { filter: `url(#${filterId})` } : {}"
  >
    <defs>
      <filter :id="filterId" color-interpolation-filters="sRGB">
        <feColorMatrix type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 1 0" />
      </filter>
    </defs>
    <rect :width="width" :height="height" fill="#fff" />
    <text
      v-for="(line, i) in fit.lines"
      :key="i"
      :x="width / 2"
      :y="lineY(i)"
      :font-size="fit.size"
      :fill="color"
      :direction="rtl ? 'rtl' : 'ltr'"
      text-anchor="middle"
      dominant-baseline="central"
      class="msg secret"
    >{{ line }}</text>
    <g class="noise">
      <template v-for="(it, i) in noise" :key="i">
        <text
          v-if="it.type === 'letter'"
          :x="it.x" :y="it.y" :font-size="it.size" :fill="it.color"
          :transform="`rotate(${it.rot.toFixed(1)} ${it.x.toFixed(1)} ${it.y.toFixed(1)})`"
          text-anchor="middle" dominant-baseline="central" class="msg"
        >{{ it.char }}</text>
        <path v-else-if="it.type === 'path'" :d="it.d" :stroke="it.color" :stroke-width="it.width" fill="none" stroke-linecap="round" />
        <circle v-else :cx="it.x" :cy="it.y" :r="it.r" :stroke="it.color" :stroke-width="it.width" fill="none" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.red-area {
  display: block;
}
.msg {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
}
.msg.secret {
  font-weight: 500;
}
/* Overlapping inks darken each other, as on paper. */
.noise {
  mix-blend-mode: multiply;
}
</style>
