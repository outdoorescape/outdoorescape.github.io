<script setup>
// The text area of a grille sheet: highlights (behind), the text, and the cut
// windows (on top). Works for both layouts, since every cell carries its
// window rectangle in mm from the layer's top-left corner.
import { computed } from "vue";
import FlowText from "./FlowText.vue";

const props = defineProps({
  geo: { type: Object, required: true },
  layout: { type: Object, required: true },
  paragraphs: { type: Array, default: () => [] },
  rtl: { type: Boolean, default: true },
  solution: { type: Array, default: () => [] },
  showText: { type: Boolean, default: false },
  showWindows: { type: Boolean, default: false },
  highlight: { type: Boolean, default: false },
  windowStyle: { type: String, default: "dashed" },
  bold: { type: Boolean, default: false },
  // Ids of windows that touch another one: ringed in red, on screen only.
  trouble: { type: Array, default: () => [] },
});

const mm = (v) => `${v.toFixed(2)}mm`;
const rect = (r) => ({ left: mm(r.x), top: mm(r.y), width: mm(r.w), height: mm(r.h) });

const troubleCells = computed(() => {
  const ids = new Set(props.trouble);
  return props.solution.filter((c) => ids.has(c.id));
});

const layerStyle = computed(() => ({
  top: mm(props.geo.gridTop),
  left: mm((props.geo.frameW - props.layout.width) / 2),
  width: mm(props.layout.width),
  height: mm(props.geo.gridH),
}));

const gridLetters = computed(() =>
  props.layout.mode !== "grid"
    ? []
    : props.layout.cells.map((c) => ({
        id: c.id,
        char: c.char,
        style: {
          ...rect(c),
          lineHeight: mm(c.h),
          fontSize: `${props.layout.fontPt}pt`,
          fontWeight: props.bold ? 700 : 500,
        },
      })),
);
</script>

<template>
  <div class="grid-layer" :style="layerStyle">
    <template v-if="highlight">
      <div v-for="c in solution" :key="'h' + c.id" class="hl-mark" :style="rect(c.win)" />
    </template>

    <div v-for="c in troubleCells" :key="'t' + c.id" class="hl-mark trouble" :style="rect(c.win)" />

    <template v-if="showText">
      <FlowText
        v-if="layout.mode === 'flow'"
        :paragraphs="paragraphs" :rtl="rtl" :width-mm="layout.width" :font-pt="layout.fontPt" :bold="bold"
      />
      <template v-else>
        <div v-for="l in gridLetters" :key="'c' + l.id" class="char-cell" :style="l.style">{{ l.char }}</div>
      </template>
    </template>

    <template v-if="showWindows">
      <div v-for="c in solution" :key="'w' + c.id" class="cut-window" :class="windowStyle" :style="rect(c.win)" />
    </template>
  </div>
</template>

<style scoped>
.grid-layer {
  position: absolute;
}
.grid-layer > * {
  position: absolute;
}
.grid-layer > .flow-text {
  top: 0;
  left: 0;
}
.char-cell {
  text-align: center;
  font-family: "Miriam Fixed", "DejaVu Sans Mono", "Courier New", monospace;
  font-weight: 500;
}
.hl-mark {
  background: #fef08a;
  border-radius: 1px;
}
/* A .hl-mark too, so it never prints (style.css). */
.hl-mark.trouble {
  background: rgba(220, 38, 38, 0.18);
  outline: 0.5mm solid #dc2626;
  outline-offset: 0.3mm;
}
.cut-window.dashed {
  border: 1pt dashed #111;
}
.cut-window.solid {
  background: #9ca3af;
  border: 0.6pt solid #111;
}
</style>
