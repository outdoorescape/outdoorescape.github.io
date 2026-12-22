<script setup>
import { computed, shallowRef, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { rasterizeText } from "../../print/rasterize.js";
import { makeShares, mirror, sheetPath, stack } from "./overlay.js";
import { EXAMPLE_MESSAGE } from "../exampleMessage.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: EXAMPLE_MESSAGE.he },
  en: { message: EXAMPLE_MESSAGE.en },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.overlay.v1", () => ({
  ...DEFAULTS[lang.value],
  pixel: 2.5,
  paper: "A4",
  mirror: false,
  preview: false,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper);

const text = computed(() => input.message.trim());
const rtl = computed(() => (text.value.match(/[֐-׿]/g) || []).length >= (text.value.match(/[A-Za-z]/g) || []).length);
const frame = computed(() => sheetGeometry(input.paper));
const pixel = computed(() => Math.max(1, +input.pixel || 2.5));
const sub = computed(() => pixel.value / 2);
const inset = computed(() => frame.value.mark + 2);
const grid = computed(() => ({
  cols: Math.floor((frame.value.frameW - 2 * inset.value) / pixel.value),
  rows: Math.floor((frame.value.frameH - 2 * inset.value) / pixel.value),
}));

// The bitmap needs the font, so it is made asynchronously.
const bitmap = shallowRef(null);
let token = 0;
watch(
  [text, grid, rtl],
  async () => {
    const my = ++token;
    if (!text.value) return (bitmap.value = null);
    const bm = await rasterizeText(text.value, grid.value.cols, grid.value.rows, { rtl: rtl.value });
    if (my === token) bitmap.value = bm;
  },
  { immediate: true },
);

const sheets = computed(() => {
  if (!bitmap.value) return null;
  const { a, b } = makeShares(bitmap.value, Math.max(1, parseInt(input.seed, 10) || 1));
  const printedB = input.mirror ? mirror(b) : b;
  return {
    a: sheetPath(a, sub.value),
    b: sheetPath(printedB, sub.value),
    both: sheetPath(stack(a, b), sub.value),
  };
});

const size = computed(() => ({ w: grid.value.cols * pixel.value, h: grid.value.rows * pixel.value }));
const box = computed(() => ({
  left: mm((frame.value.frameW - size.value.w) / 2),
  top: mm((frame.value.frameH - size.value.h) / 2),
  width: mm(size.value.w),
  height: mm(size.value.h),
}));

const problems = computed(() => {
  const list = [];
  if (!text.value) list.push({ level: "error", code: "no-message" });
  if (pixel.value < 1.5) list.push({ level: "warning", code: "pixel-small" });
  return list;
});
const ok = computed(() => !problems.value.some((p) => p.level === "error"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);
const titleMm = computed(() => frame.value.titlePt * 0.3528 * 1.9);

function print() {
  flush();
  setTimeout(() => window.print(), 300);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("overlay.title") }}</h1>
        <p class="sub">{{ t("overlay.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="ov-msg">{{ t("overlay.message") }}</label>
        <textarea id="ov-msg" v-model="s.message" dir="auto" class="short" />
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ov-pixel">{{ t("overlay.pixel") }}</label>
          <input id="ov-pixel" type="number" min="1" max="8" step="0.5" v-model.number="s.pixel" />
        </div>
        <div>
          <label for="ov-paper">{{ t("overlay.paper") }}</label>
          <select id="ov-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>
      <p class="hint">{{ t("overlay.pixelHint") }}</p>

      <div class="checks">
        <label><input type="checkbox" v-model="s.preview" /> {{ t("overlay.preview") }}</label>
        <label><input type="checkbox" v-model="s.mirror" /> {{ t("overlay.mirror") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("overlay.answerKey") }}</label>
        <label><input type="checkbox" v-model="s.phone" /> {{ t("overlay.phone") }}</label>
      </div>
      <p v-if="input.phone" class="hint">{{ t("overlay.phoneHint") }}</p>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok || !sheets">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok && !sheets">{{ t("overlay.working") }}</p>
        <p v-if="ok && sheets">{{ t("overlay.summary", { ...grid, sub: sub }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("overlay.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok && sheets">
      <PrintSheet marks :geo="frame" :dir="sheetDir" :label="t('overlay.pageA')">
        <svg class="share" :style="box" :viewBox="`0 0 ${size.w} ${size.h}`">
          <path :d="input.preview ? sheets.both : sheets.a" />
          <rect :width="size.w" :height="size.h" class="edge" />
        </svg>
        <span class="tag" :style="{ top: mm((frame.frameH + size.h) / 2 + 1) }">A</span>
      </PrintSheet>

      <PrintSheet marks :geo="frame" :dir="sheetDir" :label="t('overlay.pageB')">
        <svg class="share" :style="box" :viewBox="`0 0 ${size.w} ${size.h}`">
          <path :d="sheets.b" />
          <rect :width="size.w" :height="size.h" class="edge" />
        </svg>
        <span class="tag" :style="{ top: mm((frame.frameH + size.h) / 2 + 1) }">B</span>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('overlay.sheet.keyTitle')" :label="t('overlay.pageKey')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 4) }">
          <p><strong>{{ sheetT("overlay.sheet.message") }}</strong> {{ text }}</p>
          <p>{{ sheetT("overlay.sheet.stacked") }}</p>
          <svg class="mini" :viewBox="`0 0 ${size.w} ${size.h}`" :style="{ width: mm(size.w * 0.5), height: mm(size.h * 0.5) }">
            <path :d="sheets.both" />
            <rect :width="size.w" :height="size.h" class="edge" />
          </svg>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 70px !important;
}
.hint {
  margin-top: -8px;
}
.share {
  position: absolute;
}
.share path,
.mini path {
  fill: #000;
  stroke: none;
  shape-rendering: crispEdges;
}
.edge {
  fill: none;
  stroke: #000;
  stroke-width: 0.4;
}
.tag {
  position: absolute;
  left: 50%;
  font-size: 9pt;
  font-weight: 700;
  transform: translateX(-50%);
}
.key {
  position: absolute;
  left: 6mm;
  right: 6mm;
  display: flex;
  flex-direction: column;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 12pt;
}
.mini {
  align-self: center;
}
</style>
