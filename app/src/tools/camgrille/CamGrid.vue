<script setup>
// The grid as one square (side in mm): the poster, the game master's key
// (windows marked) or a paper mask to cut (for players without the phone).
import { computed } from "vue";
import { MARGIN, MARK } from "./camgrille.js";

const props = defineProps({
  plan: { type: Object, required: true },
  side: { type: Number, required: true },
  variant: { type: String, default: "poster" }, // poster | key | mask
});

const n = computed(() => props.plan.size);
const total = computed(() => n.value + 2 * MARGIN);
const corners = computed(() => {
  const far = total.value - MARK;
  return [[0, 0], [far, 0], [0, far], [far, far]];
});
const cells = computed(() =>
  props.plan.grid.map((ch, k) => ({ k, ch, x: MARGIN + (k % n.value), y: MARGIN + Math.floor(k / n.value) })),
);
const open = computed(() => new Set(props.plan.windows));
const order = computed(() => new Map(props.plan.windows.map((k, j) => [k, j + 1])));
const lines = computed(() => Array.from({ length: n.value + 1 }, (_, i) => MARGIN + i));
</script>

<template>
  <svg :width="`${side}mm`" :height="`${side}mm`" :viewBox="`0 0 ${total} ${total}`" class="cam-grid" :class="variant">
    <template v-if="variant === 'mask'">
      <rect :x="MARGIN" :y="MARGIN" :width="n" :height="n" class="shade" />
      <rect
        v-for="k in plan.windows" :key="k"
        :x="MARGIN + (k % n) + 0.08" :y="MARGIN + Math.floor(k / n) + 0.08" width="0.84" height="0.84"
        class="hole"
      />
      <rect v-for="(c, i) in corners" :key="'c' + i" :x="c[0]" :y="c[1]" :width="MARK" :height="MARK" class="corner-cut" />
    </template>
    <template v-else>
      <rect v-for="(c, i) in corners" :key="'c' + i" :x="c[0]" :y="c[1]" :width="MARK" :height="MARK" class="corner" />
      <template v-if="variant === 'key'">
        <rect
          v-for="k in plan.windows" :key="'w' + k"
          :x="MARGIN + (k % n)" :y="MARGIN + Math.floor(k / n)" width="1" height="1" class="win"
        />
      </template>
      <line v-for="v in lines" :key="'v' + v" :x1="v" :x2="v" :y1="MARGIN" :y2="MARGIN + n" class="rule" />
      <line v-for="v in lines" :key="'h' + v" :y1="v" :y2="v" :x1="MARGIN" :x2="MARGIN + n" class="rule" />
      <text
        v-for="c in cells" :key="c.k" :x="c.x + 0.5" :y="c.y + 0.53"
        text-anchor="middle" dominant-baseline="central" class="ch" :class="{ on: variant === 'key' && open.has(c.k) }"
      >{{ c.ch }}</text>
      <template v-if="variant === 'key'">
        <text
          v-for="[k, j] in order" :key="'n' + k" :x="MARGIN + (k % n) + 0.06" :y="MARGIN + Math.floor(k / n) + 0.2"
          class="num"
        >{{ j }}</text>
      </template>
    </template>
  </svg>
</template>

<style scoped>
.cam-grid {
  display: block;
}
.corner {
  fill: #000;
}
.rule {
  stroke: #222;
  stroke-width: 0.03;
}
.ch {
  font: 700 0.66px "Heebo", Arial, sans-serif;
  fill: #111;
}
.ch.on {
  fill: #c0392b;
}
.win {
  fill: #ffe9a8;
}
.num {
  font: 500 0.18px "Heebo", Arial, sans-serif;
  fill: #555;
}
.shade {
  fill: #d4d4d4;
  stroke: #222;
  stroke-width: 0.03;
}
.hole {
  fill: #fff;
  stroke: #222;
  stroke-width: 0.035;
  stroke-dasharray: 0.12 0.08;
}
.corner-cut {
  fill: #fff;
  stroke: #000;
  stroke-width: 0.035;
  stroke-dasharray: 0.12 0.08;
}
</style>
