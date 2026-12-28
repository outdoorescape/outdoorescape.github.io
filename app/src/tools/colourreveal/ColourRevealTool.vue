<script setup>
import { computed, onMounted, ref, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { pictureById, picturesFor } from "../pictures/pictures.js";
import { cellsFromPixels, hex, LEVELS, MODES, planReveal } from "./colourreveal.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.colour-reveal.v1", () => ({
  answer: "tree",
  where: "home",
  level: "medium",
  mode: "shapes",
  colours: 4,
  title: "",
  paper: "A4",
  landscape: false,
  answerKey: true,
  seed: 1,
}));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const choices = computed(() => picturesFor(input.where));
const picture = computed(() => pictureById(input.answer));
const n = computed(() => LEVELS[input.level] || LEVELS.medium);
const title = computed(() => input.title.trim() || t(`cr.sheet.title.${input.mode}`));

// The picture is drawn on a canvas with the browser's own emoji, then averaged into cells.
const cells = ref(null);
const EMOJI_FONT = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
async function draw() {
  const pic = picture.value;
  if (!pic) return (cells.value = null);
  const px = n.value * 12;
  try {
    await document.fonts?.load?.(`${px}px ${EMOJI_FONT}`, pic.emoji);
  } catch {
    // the font may not be a web font: draw with what there is
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.font = `${Math.round(px * 0.84)}px ${EMOJI_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pic.emoji, px / 2, px / 2 + px * 0.04);
  cells.value = { list: cellsFromPixels(ctx.getImageData(0, 0, px, px).data, px, n.value), n: n.value };
}
onMounted(draw);
watch([() => input.answer, n], draw);

const plan = computed(() =>
  cells.value
    ? planReveal(cells.value.list, cells.value.n, { mode: input.mode, colours: Math.max(2, Math.min(6, parseInt(input.colours, 10) || 4)), seed: Math.max(1, parseInt(input.seed, 10) || 1) })
    : { problems: [{ level: "error", code: picture.value ? "cr-drawing" : "cr-no-answer" }], cols: 0, rows: 0, on: [] },
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

// The grid fills the page under the title, with the key (what to colour) below it.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 3;
  const keyMm = 16;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - keyMm;
  const cell = plan.value.cols ? Math.min(w / plan.value.cols, h / plan.value.rows, 14) : 0;
  return { top, w, h, cell, keyMm, gridW: cell * plan.value.cols, gridH: cell * plan.value.rows };
});
const answerName = computed(() => (picture.value ? picture.value[lang.value] : ""));
// The marks drawn alike, so that no shape stands out by its size in a font.
const SHAPES = {
  "●": "M50 18a32 32 0 1 0 0.01 0z",
  "■": "M22 22h56v56h-56z",
  "▲": "M50 16l36 64h-72z",
  "◆": "M50 12l36 38-36 38-36-38z",
};
const colourOf = (i) => (plan.value.mode === "numbers" ? hex(plan.value.palette[plan.value.numbers[i] - 1] || [255, 255, 255]) : "#333");

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("cr.title") }}</h1>
        <p class="sub">{{ t("cr.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="cr-where">{{ t("cr.where") }}</label>
          <select id="cr-where" v-model="s.where">
            <option value="home">{{ t("cr.where.home") }}</option>
            <option value="garden">{{ t("cr.where.out") }}</option>
          </select>
        </div>
        <div>
          <label for="cr-answer">{{ t("cr.answer") }}</label>
          <select id="cr-answer" v-model="s.answer">
            <option v-for="p in choices" :key="p.id" :value="p.id">{{ p.emoji }} {{ p[lang] }}</option>
          </select>
        </div>
      </div>
      <p class="hint">{{ t("cr.answerHint") }}</p>

      <div>
        <label for="cr-mode">{{ t("cr.mode") }}</label>
        <select id="cr-mode" v-model="s.mode">
          <option v-for="m in MODES" :key="m" :value="m">{{ t(`cr.mode.${m}`) }}</option>
        </select>
      </div>

      <div class="row">
        <div>
          <label for="cr-level">{{ t("cr.level") }}</label>
          <select id="cr-level" v-model="s.level">
            <option v-for="(size, l) in LEVELS" :key="l" :value="l">{{ t(`cr.level.${l}`, { n: size }) }}</option>
          </select>
        </div>
        <div v-if="input.mode === 'numbers'">
          <label for="cr-colours">{{ t("cr.colours") }}</label>
          <select id="cr-colours" v-model.number="s.colours">
            <option v-for="k in [2, 3, 4, 5, 6]" :key="k" :value="k">{{ k }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="cr-paper">{{ t("cr.paper") }}</label>
          <select id="cr-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("cr.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="cr-title">{{ t("cr.sheetTitle") }}</label>
        <input id="cr-title" type="text" dir="auto" v-model="s.title" :placeholder="t(`cr.sheet.title.${input.mode}`)" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("cr.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="input.mode === 'shapes'" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("cr.summary", { cols: plan.cols, rows: plan.rows, k: plan.on.filter(Boolean).length, answer: answerName }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t(`cr.tip.${input.mode}`) }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="title" :label="t('cr.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <div class="grid" dir="ltr" :style="{ width: mm(layout.gridW), gridTemplateColumns: `repeat(${plan.cols}, ${mm(layout.cell)})`, gridAutoRows: mm(layout.cell) }">
            <span v-for="(_, i) in plan.on" :key="i" class="cell" :style="{ fontSize: mm(layout.cell * 0.42) }">
              <svg v-if="plan.mode === 'shapes'" viewBox="0 0 100 100" class="mark" aria-hidden="true"><path :d="SHAPES[plan.marks[i]]" /></svg>
              <template v-else>{{ plan.numbers[i] || "" }}</template>
            </span>
          </div>
          <div class="legend" :style="{ height: mm(layout.keyMm) }">
            <template v-if="plan.mode === 'shapes'">
              <span class="swatch shape"><svg viewBox="0 0 100 100" class="mark" aria-hidden="true"><path :d="SHAPES['●']" /></svg></span>
              <span class="arrow" aria-hidden="true">→</span>
              <span class="crayon" aria-hidden="true">🖍️</span>
              <span class="say">{{ t("cr.sheet.ask.shapes") }}</span>
            </template>
            <template v-else>
              <span v-for="(c, k) in plan.palette" :key="k" class="swatch" :style="{ background: hex(c) }"><b>{{ k + 1 }}</b></span>
              <span class="say">{{ t("cr.sheet.ask.numbers") }}</span>
            </template>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('cr.sheet.keyTitle')" :label="t('cr.pageKey')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <div class="grid" dir="ltr" :style="{ width: mm(layout.gridW), gridTemplateColumns: `repeat(${plan.cols}, ${mm(layout.cell)})`, gridAutoRows: mm(layout.cell) }">
            <span v-for="(on, i) in plan.on" :key="i" class="cell" :style="on ? { background: colourOf(i) } : {}" />
          </div>
          <p class="key-answer">{{ t("cr.sheet.keyAnswer", { emoji: picture.emoji, name: answerName }) }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.grid {
  display: grid;
  border: 0.5mm solid #222;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.cell {
  box-sizing: border-box;
  border: 0.2mm solid #9a9a9a;
  display: grid;
  place-items: center;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  color: #444;
  line-height: 1;
}
.mark {
  width: 52%;
  height: 52%;
  fill: #444;
}
.swatch.shape .mark {
  width: 80%;
  height: 80%;
}
.legend {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3mm;
  font: 11pt "Heebo", Arial, sans-serif;
}
.swatch {
  width: 10mm;
  height: 10mm;
  border: 0.4mm solid #222;
  border-radius: 2mm;
  display: grid;
  place-items: center;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.swatch b {
  font: 700 12pt "Heebo", Arial, sans-serif;
  color: #fff;
  text-shadow: 0 0 2px #000, 0 0 2px #000;
}
.swatch.shape {
  font-size: 18pt;
  border: none;
}
.arrow,
.crayon {
  font-size: 18pt;
}
.say {
  color: #333;
  margin-inline-start: 2mm;
}
.key-answer {
  margin: 4mm 0 0;
  font: 700 13pt "Heebo", Arial, sans-serif;
}
</style>
