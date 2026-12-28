<script setup>
// A slider decoder on the phone: the card, and the strip lying along it, as
// the printed pieces draw them. Drag the strip (or use the arrows) and it
// stops at each place; at one place only, the two halves make the message.
// On a transparency (overlay) the strip lies over the card; in a sleeve
// (window) it runs under the tops of the letters.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import SegmentRow from "../tools/slider/SegmentRow.vue";
import FragmentRow from "../tools/slider/FragmentRow.vue";
import HalfRow from "../tools/slider/HalfRow.vue";
import { halfGeometry } from "../tools/slider/halves.js";

const props = defineProps({
  slider: { type: Object, required: true }, // phonePuzzles.js sliderOf
  words: { type: Object, required: true },
});

const sl = props.slider;
const rtl = !!sl.r;
const Row = sl.v === "s" ? SegmentRow : sl.v === "f" ? FragmentRow : HalfRow;
const MM = 96 / 25.4; // CSS pixels in a millimetre

// Each piece's width and height (mm), as its component draws it.
function size(piece, isStrip) {
  if (sl.v === "s") {
    const w = piece.count * piece.pitch + 2 * piece.pad - (piece.pitch - piece.charW);
    return [w, 2 * piece.charW + piece.vpad + (piece.vpadBottom ?? piece.vpad) + (piece.numbers ? 5 : 0)];
  }
  if (sl.v === "f") return [piece.places.length * piece.pitch + 2 * piece.pad, 1.05 * piece.fontMm + piece.vpad + (piece.vpadBottom ?? piece.vpad) + (piece.numbers ? 5 : 0)];
  const g = halfGeometry(piece.fontMm);
  return [piece.chars.length * g.pitch + 2 * piece.pad, isStrip ? piece.height : g.panelH];
}
const [cardW, cardH] = size(sl.card, false);
const [stripW, stripH] = size(sl.strip, true);
const SIDE = sl.p * 1.5; // room each side of the card, where the strip sticks out
const boxW = cardW + 2 * SIDE;
const top = sl.v === "w" ? 0.5 : 0; // the strip in its sleeve sits just under the panel's top
const boxH = Math.max(cardH, top + stripH) + 2;

// Where the strip stands: 0 … k − 1 places along (fractional while dragging).
const last = Math.max(0, sl.k - 1);
const at = ref(0);
const stripX = computed(() => (rtl ? SIDE + cardW - stripW + at.value * sl.p : SIDE - at.value * sl.p));

const box = ref(null);
const scale = ref(1);
let ro;
onMounted(() => {
  const fit = () => (scale.value = Math.min(2, (box.value?.clientWidth || 320) / (boxW * MM)));
  ro = new ResizeObserver(fit);
  ro.observe(box.value);
  fit();
});
onBeforeUnmount(() => ro?.disconnect());

const step = (by) => (at.value = Math.max(0, Math.min(last, Math.round(at.value) + by)));
let drag = null;
function down(e) {
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, at: at.value };
}
function move(e) {
  if (!drag) return;
  // Dragging the strip toward the reading's start moves it along.
  const mm = (e.clientX - drag.x) / (scale.value * MM);
  const by = (rtl ? mm : -mm) / sl.p;
  at.value = Math.max(0, Math.min(last, drag.at + by));
}
function up() {
  if (!drag) return;
  drag = null;
  at.value = Math.round(at.value);
}
function key(e) {
  const forward = rtl ? "ArrowRight" : "ArrowLeft";
  const back = rtl ? "ArrowLeft" : "ArrowRight";
  if (e.key === forward) step(1);
  else if (e.key === back) step(-1);
  else return;
  e.preventDefault();
}
</script>

<template>
  <div class="slider-view">
    <div
      ref="box"
      class="slide-box"
      :style="{ height: `${boxH * MM * scale}px` }"
      tabindex="0"
      role="slider"
      :aria-label="words.aria"
      :aria-valuemin="1"
      :aria-valuemax="last + 1"
      :aria-valuenow="Math.round(at) + 1"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @keydown="key"
    >
      <div class="inner" :style="{ width: `${boxW}mm`, height: `${boxH}mm`, transform: `scale(${scale})` }">
        <!-- The sleeve's strip runs underneath; a transparency lies on top. -->
        <div v-if="sl.v === 'w'" class="strip" :style="{ left: `${stripX}mm`, top: `${top}mm` }">
          <component :is="Row" v-bind="sl.strip" />
        </div>
        <div class="card" :class="{ sleeve: sl.v === 'w' }" :style="{ left: `${SIDE}mm`, width: `${cardW}mm`, height: `${cardH}mm` }">
          <component :is="Row" v-bind="sl.card" />
        </div>
        <div v-if="sl.v !== 'w'" class="strip film" :style="{ left: `${stripX}mm`, top: `${top}mm`, width: `${stripW}mm`, height: `${stripH}mm` }">
          <component :is="Row" v-bind="sl.strip" />
        </div>
      </div>
    </div>
    <div class="slide-buttons">
      <button type="button" class="ghost" :disabled="Math.round(at) >= last" :aria-label="words.forward" @click="step(1)">{{ rtl ? "→" : "←" }}</button>
      <span class="small">{{ words.place(Math.round(at) + 1, last + 1) }}</span>
      <button type="button" class="ghost" :disabled="Math.round(at) <= 0" :aria-label="words.back" @click="step(-1)">{{ rtl ? "←" : "→" }}</button>
    </div>
    <p class="small">{{ words.hint }}</p>
  </div>
</template>

<style scoped>
.slider-view {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.slide-box {
  position: relative;
  overflow: hidden;
  touch-action: pan-y;
  user-select: none;
  cursor: grab;
  background: #fff;
  border-radius: 0.6rem;
  direction: ltr;
}
.inner {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
}
.card,
.strip {
  position: absolute;
  top: 0;
}
.card {
  background: #fffdf8;
  box-shadow: 0 0 0 0.3mm #c9bfae;
}
/* The sleeve: only the tops are printed on it; the strip shows through its window. */
.card.sleeve {
  background: none;
}
.strip.film {
  background: rgba(150, 190, 230, 0.18);
  box-shadow: 0 0 0 0.3mm #7a9cc0;
}
.slide-buttons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
}
</style>
