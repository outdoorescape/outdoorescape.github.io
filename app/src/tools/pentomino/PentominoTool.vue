<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PentominoShape from "./PentominoShape.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { flatPiece, MAX_PIECES, planPentomino } from "./pentomino.js";
import { pentominoDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.pentomino.v1", () => pentominoDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() =>
  planPentomino({ code: input.code, pieces: input.pieces, seed: Math.max(1, parseInt(input.seed, 10) || 1), paper: input.paper, cell: input.cell }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const warnings = computed(() => plan.value.problems.filter((p) => p.level !== "info"));
const notes = computed(() => plan.value.problems.filter((p) => p.level === "info"));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const maxDigits = computed(() => Math.min(6, Math.max(3, Math.min(MAX_PIECES, parseInt(input.pieces, 10) || 5))));
const cell = computed(() => plan.value.bounds.cell);

const frame = computed(() => sheetGeometry(input.paper));
const textPt = computed(() => Math.min(12, frame.value.maxPt));
const titleTop = computed(() => frame.value.titlePt * PT_TO_MM * 1.9 + frame.value.mark + 2);
// The legend: each piece small, laid flat, with its digit.
const legendCell = computed(() => (input.paper === "A6" ? 2.6 : input.paper === "A5" ? 3.2 : 4));
const legend = computed(() => plan.value.pieces.map((p) => ({ name: p.name, digit: p.digit, cells: flatPiece(p.name) })));

// The cut-out sheet: the pieces laid flat in rows, at true size.
const cutPages = computed(() => {
  if (!input.cutout || !ok.value) return [];
  const f = frame.value;
  const gap = 6;
  const W = f.frameW - 2 * f.mark;
  const H = f.frameH - 2 * f.mark - 12;
  const pages = [[]];
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const p of plan.value.pieces) {
    const cells = flatPiece(p.name);
    const w = (Math.max(...cells.map(([, c]) => c)) + 1) * cell.value + 1;
    const h = (Math.max(...cells.map(([r]) => r)) + 1) * cell.value + 1;
    if (x && x + w > W) {
      x = 0;
      y += rowH + gap;
      rowH = 0;
    }
    if (y && y + h > H) {
      pages.push([]);
      x = 0;
      y = 0;
      rowH = 0;
    }
    pages.at(-1).push({ name: p.name, cells, x, y });
    x += w + gap;
    rowH = Math.max(rowH, h);
  }
  return pages;
});
// A length of n squares in cm, one decimal at most.
const sizeCm = (n) => String(Math.round(n * cell.value) / 10).replace(".", lang.value === "en" ? "." : ",");

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("pt.title") }}</h1>
        <p class="sub">{{ t("pt.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="pt-code">{{ t("pt.code") }}</label>
        <input id="pt-code" type="text" dir="ltr" inputmode="numeric" v-model="s.code" />
        <p class="hint">{{ t("pt.codeHint", { max: maxDigits }) }}</p>
      </div>

      <div class="row">
        <div>
          <label for="pt-pieces">{{ t("pt.pieces") }}</label>
          <input id="pt-pieces" type="number" min="3" :max="MAX_PIECES" step="1" v-model.number="s.pieces" />
          <p class="hint">{{ t("pt.piecesHint") }}</p>
        </div>
        <div>
          <label for="pt-cell">{{ t("pt.cell") }}</label>
          <input id="pt-cell" type="number" min="8" max="40" step="0.5" v-model.number="s.cell" />
          <p class="hint">{{ t("pt.cellHint") }}</p>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.grid" /> {{ t("pt.grid") }}</label>
        <label><input type="checkbox" v-model="s.cutout" /> {{ t("pt.cutout") }}</label>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="pt-title">{{ t("pt.sheetTitle") }}</label>
          <input id="pt-title" type="text" dir="auto" v-model="s.title" :placeholder="t('pt.sheet.title')" />
        </div>
        <div>
          <label for="pt-paper">{{ t("pt.paper") }}</label>
          <select id="pt-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("pt.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("pt.summary", { n: plan.pieces.length, w: sizeCm(plan.cols), h: sizeCm(plan.rows) }) }}</p>
        <p v-for="(p, i) in [...warnings, ...notes]" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("pt.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim() || t('pt.sheet.title')" :label="t('pt.pagePuzzle')">
        <div class="sheet-body" :style="{ top: mm(titleTop), left: mm(frame.mark), right: mm(frame.mark), bottom: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="rules">{{ t("pt.sheet.rules") }} {{ t("pt.sheet.code") }}</p>
          <div class="legend" data-fig="pt-legend">
            <div v-for="p in legend" :key="p.name" class="legend-item">
              <PentominoShape :cells="p.cells" :cell="legendCell" :grid="false" fill="#ececec" :edge="0.4" />
              <span class="digit">{{ p.digit }}</span>
            </div>
          </div>
          <div class="shape">
            <PentominoShape :cells="plan.cells" :cell="cell" :marks="plan.marks" :grid="input.grid" data-fig="pt-shape" />
          </div>
          <p class="code-line">
            <span>{{ t("pt.sheet.fill") }}</span>
            <span class="boxes" dir="ltr">
              <span v-for="m in plan.marks" :key="m.n" class="box" :style="{ width: mm(9), height: mm(9) }"><small>{{ m.n }}</small></span>
            </span>
          </p>
        </div>
      </PrintSheet>

      <PrintSheet v-for="(page, i) in cutPages" :key="`cut${i}`" :geo="frame" :dir="sheetDir" :label="t('pt.pagePieces', { n: i + 1, of: cutPages.length })">
        <p class="cut-note" :style="{ top: mm(frame.mark), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">✂ {{ t("pt.sheet.cut") }}</p>
        <div class="cut-area" :style="{ top: mm(frame.mark + 12), left: mm(frame.mark) }">
          <div v-for="p in page" :key="p.name" class="cut-piece" :style="{ left: mm(p.x), top: mm(p.y) }">
            <PentominoShape :cells="p.cells" :cell="cell" :grid="input.grid" :edge="0.5" />
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('pt.sheet.keyTitle')" :label="t('pt.pageKey')">
        <div class="sheet-body key" :style="{ top: mm(titleTop + 2), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="key-code"><b>{{ t("pt.sheet.keyCode") }}</b> <span dir="ltr">{{ plan.code }}</span></p>
          <p>{{ t("pt.sheet.keyWays", { ways: plan.ways }) }}</p>
          <p>
            {{ t("pt.sheet.keyMarks") }}
            <span dir="ltr" class="marks-list">
              <span v-for="m in plan.marks" :key="m.n" class="mark-item">({{ m.n }}) {{ m.piece }} = {{ plan.code[m.n - 1] }}</span>
            </span>
          </p>
          <div class="shape">
            <PentominoShape :cells="plan.cells" :cell="Math.min(cell, 14)" :marks="plan.marks" :pieces="plan.pieces" :grid="false" :edge="1" />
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
  direction: ltr;
}
.cut-piece {
  position: absolute;
}
.key-code {
  font-size: 1.25em;
}
.marks-list {
  display: inline-block;
}
.mark-item {
  display: inline-block;
  margin: 0 1.5mm;
  font-weight: 700;
}
</style>
