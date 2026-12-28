<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import TangramShape from "./TangramShape.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { MAX_DIGITS, planTangram } from "./tangram.js";
import { KIND, NAMES, PIECES } from "./pieces.js";
import { tangramDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.tangram.v1", () => tangramDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() => planTangram({ code: input.code, seed: Math.max(1, parseInt(input.seed, 10) || 1), paper: input.paper, unit: input.unit }));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const warnings = computed(() => plan.value.problems.filter((p) => p.level !== "info"));
const notes = computed(() => plan.value.problems.filter((p) => p.level === "info"));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const unit = computed(() => plan.value.bounds.unit);

const frame = computed(() => sheetGeometry(input.paper));
const textPt = computed(() => Math.min(12, frame.value.maxPt));
const titleTop = computed(() => frame.value.titlePt * PT_TO_MM * 1.9 + frame.value.mark + 2);
// The legend: each of the seven pieces small, as in the classic square, with its digit.
const legendUnit = computed(() => (input.paper === "A6" ? 2.4 : input.paper === "A5" ? 3 : 3.6));
const legend = computed(() => NAMES.map((n) => ({ name: n, digit: plan.value.digits[KIND[n]], tris: PIECES[n] })));
// The cut-out sheet: the classic square, its seven pieces outlined, at true size.
const square = computed(() => {
  const tris = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) tris.push([r, c, k]);
  return tris;
});
const squarePieces = computed(() => {
  // The pieces where the classic square has them (pieces.js keeps them moved to the top left).
  const at = { L1: [0, 0], L2: [0, 0], M: [2, 2], Q: [1, 2], S1: [2, 1], S2: [0, 3], P: [3, 0] };
  return NAMES.map((n) => ({ name: n, kind: KIND[n], digit: "", tris: PIECES[n].map(([r, c, k]) => [r + at[n][0], c + at[n][1], k]) }));
});
const keyUnit = computed(() => Math.min(unit.value, (frame.value.frameW - 2 * frame.value.mark) / Math.max(1, plan.value.cols), 18));
// A length of n units in cm, one decimal at most.
const sizeCm = (n) => String(Math.round(n * unit.value) / 10).replace(".", lang.value === "en" ? "." : ",");

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("tg.title") }}</h1>
        <p class="sub">{{ t("tg.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="tg-code">{{ t("tg.code") }}</label>
          <input id="tg-code" type="text" dir="ltr" inputmode="numeric" v-model="s.code" />
          <p class="hint">{{ t("tg.codeHint", { max: MAX_DIGITS }) }}</p>
        </div>
        <div>
          <label for="tg-unit">{{ t("tg.unit") }}</label>
          <input id="tg-unit" type="number" min="8" max="50" step="0.5" v-model.number="s.unit" />
          <p class="hint">{{ t("tg.unitHint") }}</p>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.grid" /> {{ t("tg.grid") }}</label>
        <label><input type="checkbox" v-model="s.cutout" /> {{ t("tg.cutout") }}</label>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="tg-title">{{ t("tg.sheetTitle") }}</label>
          <input id="tg-title" type="text" dir="auto" v-model="s.title" :placeholder="t('tg.sheet.title')" />
        </div>
        <div>
          <label for="tg-paper">{{ t("tg.paper") }}</label>
          <select id="tg-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("tg.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("tg.summary", { w: sizeCm(plan.cols), h: sizeCm(plan.rows) }) }}</p>
        <p v-for="(p, i) in [...warnings, ...notes]" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("tg.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim() || t('tg.sheet.title')" :label="t('tg.pagePuzzle')">
        <div class="sheet-body" :style="{ top: mm(titleTop), left: mm(frame.mark), right: mm(frame.mark), bottom: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="rules">{{ t("tg.sheet.rules") }} {{ t("tg.sheet.code") }}</p>
          <div class="legend" data-fig="tg-legend">
            <div v-for="p in legend" :key="p.name" class="legend-item">
              <TangramShape :tris="p.tris" :unit="legendUnit" fill="#ececec" :edge="0.4" />
              <span class="digit">{{ p.digit }}</span>
            </div>
          </div>
          <div class="shape">
            <TangramShape :tris="plan.tris" :unit="unit" :marks="plan.marks" :grid="input.grid" data-fig="tg-shape" />
          </div>
          <p class="code-line">
            <span>{{ t("tg.sheet.fill") }}</span>
            <span class="boxes" dir="ltr">
              <span v-for="m in plan.marks" :key="m.n" class="box" :style="{ width: mm(9), height: mm(9) }"><small>{{ m.n }}</small></span>
            </span>
          </p>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.cutout" :geo="frame" :dir="sheetDir" :label="t('tg.pagePieces')">
        <p class="cut-note" :style="{ top: mm(frame.mark), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">✂ {{ t("tg.sheet.cut") }}</p>
        <div class="cut-area" :style="{ top: mm(frame.mark + 14), left: mm(frame.mark), right: mm(frame.mark) }">
          <TangramShape :tris="square" :unit="unit" :pieces="squarePieces" plain :edge="0.6" />
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('tg.sheet.keyTitle')" :label="t('tg.pageKey')">
        <div class="sheet-body key" :style="{ top: mm(titleTop + 2), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="key-code"><b>{{ t("tg.sheet.keyCode") }}</b> <span dir="ltr">{{ plan.code }}</span></p>
          <p>{{ t("tg.sheet.keyWays", { ways: plan.ways }) }}</p>
          <p>{{ t("tg.sheet.keyMarks") }}</p>
          <ul class="marks-list">
            <li v-for="m in plan.marks" :key="m.n"><span dir="ltr">({{ m.n }})</span> {{ t("tg.kind." + m.kind) }} = <b>{{ plan.code[m.n - 1] }}</b></li>
          </ul>
          <div class="shape">
            <TangramShape :tris="plan.tris" :unit="keyUnit" :marks="plan.marks" :pieces="plan.pieces" :edge="0.8" />
          </div>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.sheet-body {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.sheet-body p {
  margin: 0;
}
.rules {
  line-height: 1.45;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-end;
  gap: 3mm 6mm;
  direction: ltr;
}
.legend-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1mm;
}
.digit {
  font-weight: 700;
  font-size: 1.35em;
  line-height: 1;
}
.shape {
  display: flex;
  justify-content: center;
  direction: ltr;
}
.code-line {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 2.5mm;
  font-weight: 700;
}
.boxes {
  display: flex;
  gap: 2.5mm;
}
.box {
  position: relative;
  border: 0.4mm solid #000;
  border-radius: 1mm;
  box-sizing: border-box;
}
.box small {
  position: absolute;
  top: -0.5mm;
  inset-inline-start: 0.8mm;
  font-size: 0.6em;
  font-weight: 400;
}
.cut-note {
  position: absolute;
  margin: 0;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
}
.cut-area {
  position: absolute;
  display: flex;
  justify-content: center;
  direction: ltr;
}
.key-code {
  font-size: 1.25em;
}
.marks-list {
  margin: 0;
  padding-inline-start: 5mm;
}
</style>
