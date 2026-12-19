<script setup>
// The cover text as ordinary typeset paragraphs. Used both on the printed page
// and in a hidden copy that is measured, so the two must render identically:
// keep every style that affects layout in this component.
import { FLOW_FONT, FLOW_LINE_HEIGHT, FLOW_PARA_GAP_EM } from "./grille.js";

defineProps({
  paragraphs: { type: Array, required: true },
  rtl: { type: Boolean, default: true },
  widthMm: { type: Number, required: true },
  fontPt: { type: Number, default: null }, // null: set from outside while fitting
  bold: { type: Boolean, default: false },
});
</script>

<template>
  <div
    class="flow-text"
    :dir="rtl ? 'rtl' : 'ltr'"
    :style="{
      width: `${widthMm}mm`,
      fontFamily: FLOW_FONT,
      lineHeight: FLOW_LINE_HEIGHT,
      fontWeight: bold ? 700 : 400,
      '--para-gap': `${FLOW_PARA_GAP_EM}em`,
      ...(fontPt ? { fontSize: `${fontPt}pt` } : {}),
    }"
  ><p v-for="(p, i) in paragraphs" :key="i">{{ p }}</p></div>
</template>

<style scoped>
.flow-text {
  text-align: justify;
  overflow-wrap: break-word;
  font-kerning: normal;
  color: #111;
}
p + p {
  margin-top: var(--para-gap);
}
</style>
