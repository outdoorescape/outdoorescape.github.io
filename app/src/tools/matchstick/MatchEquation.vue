<script setup>
// An equation in matches: seven-segment digits, a "+" or "−", and "=".
// `L` is a match's length in mm. For the answer key, `fix` marks the match
// that moves: where it was (faint, dashed) and where it goes (outlined).
import { computed } from "vue";
import { SEGS } from "./matchstick.js";

const props = defineProps({
  slots: { type: Array, required: true }, // [A mask, op bit, B mask, C mask]
  L: { type: Number, default: 12 },
  fix: { type: Object, default: null }, // { from, to } as [slot, bit]
});

const T = computed(() => props.L * 0.13); // match thickness
const GAP = computed(() => props.L * 0.5);
const OP = computed(() => props.L * 0.9);

// Where each segment of a digit lies, as a match from (x1, y1) to (x2, y2); the head is at the start.
function segment(ch, x0, L) {
  const p = L * 0.06; // matches don't quite touch
  return {
    a: [x0 + p, 0, x0 + L - p, 0],
    b: [x0 + L, p, x0 + L, L - p],
    c: [x0 + L, L + p, x0 + L, 2 * L - p],
    d: [x0 + p, 2 * L, x0 + L - p, 2 * L],
    e: [x0, L + p, x0, 2 * L - p],
    f: [x0, p, x0, L - p],
    g: [x0 + p, L, x0 + L - p, L],
  }[ch];
}

const layout = computed(() => {
  const L = props.L;
  const xA = 0;
  const xOp = L + GAP.value;
  const xB = xOp + OP.value + GAP.value;
  const xEq = xB + L + GAP.value;
  const xC = xEq + OP.value + GAP.value;
  const matches = [];
  const add = (key, line, on) => matches.push({ key, line, on });
  const digit = (slot, x0) => [...SEGS].forEach((ch, bit) => add(`${slot}-${bit}`, segment(ch, x0, L), (props.slots[slot] >> bit) & 1));
  digit(0, xA);
  digit(2, xB);
  digit(3, xC);
  const h = OP.value;
  add("op-h", [xOp, L, xOp + h, L], 1);
  add("1-0", [xOp + h / 2, L - h / 2, xOp + h / 2, L + h / 2], props.slots[1] & 1);
  add("eq-1", [xEq, L - L * 0.2, xEq + h, L - L * 0.2], 1);
  add("eq-2", [xEq, L + L * 0.2, xEq + h, L + L * 0.2], 1);
  return { w: xC + L, h: 2 * L, matches };
});

const keyOf = (p) => (p ? `${p[0]}-${p[1]}` : "");
const fromKey = computed(() => keyOf(props.fix?.from));
const toKey = computed(() => keyOf(props.fix?.to));
const shown = computed(() => layout.value.matches.filter((m) => m.on || m.key === fromKey.value));
const pad = computed(() => T.value * 2);
</script>

<template>
  <svg
    class="eq"
    :width="`${layout.w + 2 * pad}mm`" :height="`${layout.h + 2 * pad}mm`"
    :viewBox="`${-pad} ${-pad} ${layout.w + 2 * pad} ${layout.h + 2 * pad}`"
  >
    <g v-for="m in shown" :key="m.key" :class="{ ghost: m.key === fromKey && fix, moved: m.key === toKey && fix }">
      <line
        v-if="m.key === toKey && fix"
        :x1="m.line[0]" :y1="m.line[1]" :x2="m.line[2]" :y2="m.line[3]"
        class="halo" :stroke-width="T * 2.6"
      />
      <line :x1="m.line[0]" :y1="m.line[1]" :x2="m.line[2]" :y2="m.line[3]" class="stick" :stroke-width="T" />
      <circle :cx="m.line[0]" :cy="m.line[1]" :r="T * 0.85" class="head" />
    </g>
  </svg>
</template>

<style scoped>
.eq {
  display: block;
  direction: ltr;
  overflow: visible;
}
.stick {
  stroke: #d7a95b;
  stroke-linecap: round;
}
.head {
  fill: #8e2a1c;
}
.halo {
  stroke: #1d4ed8;
  stroke-opacity: 0.35;
  stroke-linecap: round;
}
.ghost .stick {
  stroke: #bbb;
  stroke-dasharray: 0.8 0.6;
}
.ghost .head {
  fill: #ccc;
}
</style>
