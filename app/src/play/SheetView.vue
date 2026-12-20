<script setup>
// A station's puzzle pages on the phone, as printed, with a button to print
// them. The pages are the game author's markup, so they are shown in a
// sandboxed frame of their own: no site storage, and no scripts but the one
// line here that prints when asked.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { sheetDoc } from "./sheets.js";

const props = defineProps({
  sheets: { type: Array, required: true }, // [{ html, w, h }]
  css: { type: String, default: "" },
  dir: { type: String, default: "rtl" },
  words: { type: Object, required: true },
});

const GAP = 16;
const box = ref(null);
const frame = ref(null);
const width = ref(320);
const big = ref(false);
const pageW = computed(() => Math.max(...props.sheets.map((s) => s.w)));
const pageH = computed(() => props.sheets.reduce((a, s) => a + s.h, 0) + GAP * (props.sheets.length + 1));
const scale = computed(() => (big.value ? 1 : Math.min(1, width.value / (pageW.value + 2 * GAP))));
const doc = computed(() => sheetDoc(props.sheets, props.css, props.dir, GAP));

let ro;
onMounted(() => {
  ro = new ResizeObserver(([e]) => (width.value = e.contentRect.width));
  ro.observe(box.value);
});
onBeforeUnmount(() => ro?.disconnect());

const print = () => frame.value?.contentWindow?.postMessage("print", "*");
</script>

<template>
  <div class="sheets">
    <div ref="box" class="view" :class="{ big }">
      <div :style="{ width: `${(pageW + 2 * GAP) * scale}px`, height: `${pageH * scale}px` }">
        <iframe
          ref="frame"
          :srcdoc="doc"
          sandbox="allow-scripts allow-modals"
          referrerpolicy="no-referrer"
          :title="words.puzzle"
          :style="{ width: `${pageW + 2 * GAP}px`, height: `${pageH}px`, transform: `scale(${scale})` }"
        />
      </div>
    </div>
    <div class="tools">
      <button class="tool-btn" @click="big = !big">{{ big ? words.fit : words.zoom }}</button>
      <button class="tool-btn" @click="print">🖨 {{ words.print }}</button>
    </div>
  </div>
</template>

<style scoped>
.sheets {
  margin: 10px 0 14px;
}
.view {
  background: #e9e4dc;
  border-radius: 10px;
  overflow: hidden;
}
.view.big {
  overflow: auto;
  max-height: 75vh;
}
iframe {
  display: block;
  border: 0;
  transform-origin: 0 0;
  background: transparent;
}
[dir="rtl"] iframe {
  transform-origin: 100% 0;
}
.tool-btn {
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: transparent;
  color: inherit;
  border-radius: 12px;
  font: inherit;
  font-size: 14px;
  padding: 6px 12px;
}
.tools {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 6px;
}
</style>
