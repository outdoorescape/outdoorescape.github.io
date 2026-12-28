<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import SudokuGrid from "./SudokuGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planNumberPuzzle } from "./sudoku.js";
import { numberPuzzleDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.number-puzzle.v1", () => numberPuzzleDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() =>
  planNumberPuzzle({
    size: +input.size,
    level: input.level,
    codeLength: input.codeLength,
    code: input.code,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const frame = computed(() => sheetGeometry(input.paper));
// Only digits are printed, so the sheets follow the interface language.
const rtl = computed(() => lang.value === "he");
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const boxText = computed(() => (ok.value ? `${plan.value.box[1]}×${plan.value.box[0]}` : ""));

// Layout: instructions, the grid as large as fits, then the code boxes.
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.5;
  const top = titleMm.value + f.mark + 4;
  const availW = f.frameW - 2 * f.mark;
  const notes = input.instructions ? 3 * lineMm + 4 : 0;
  const codeH = ok.value && plan.value.marks.length ? 22 : 0;
  const availH = f.frameH - top - f.mark - notes - codeH - 6;
  const size = plan.value.size || 6;
  const cell = Math.min(22, availW / size, availH / size);
  const keyCell = Math.min(cell, (availH + notes - 2 * lineMm) / size);
  const box = Math.min(14, Math.max(8, cell * 0.9));
  return { textPt, top, cell, keyCell, box };
});

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("np.title") }}</h1>
        <p class="sub">{{ t("np.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="np-size">{{ t("np.size") }}</label>
          <select id="np-size" v-model.number="s.size">
            <option :value="4">{{ t("np.size4") }}</option>
            <option :value="6">{{ t("np.size6") }}</option>
            <option :value="9">{{ t("np.size9") }}</option>
          </select>
        </div>
        <div>
          <label for="np-level">{{ t("np.level") }}</label>
          <select id="np-level" v-model="s.level">
            <option value="easy">{{ t("np.easy") }}</option>
            <option value="medium">{{ t("np.medium") }}</option>
            <option value="hard">{{ t("np.hard") }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="np-len">{{ t("np.codeLength") }}</label>
          <input id="np-len" type="number" min="0" max="8" step="1" v-model="s.codeLength" :disabled="!!String(s.code).trim()" />
        </div>
        <div>
          <label for="np-code">{{ t("np.code") }}</label>
          <input id="np-code" type="text" inputmode="numeric" dir="ltr" v-model="s.code" />
        </div>
      </div>
      <p class="hint">{{ t("np.codeHint", { size: s.size }) }}</p>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="np-mark">{{ t("np.markStyle") }}</label>
          <select id="np-mark" v-model="s.markStyle">
            <option value="square">{{ t("np.markSquare") }}</option>
            <option value="circle">{{ t("np.markCircle") }}</option>
          </select>
        </div>
        <div>
          <label for="np-paper">{{ t("np.paper") }}</label>
          <select id="np-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("np.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("np.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">
          {{ plan.code ? t("np.summary", { size: plan.size, givens: plan.givens, code: plan.code }) : t("np.summaryNoCode", { size: plan.size, givens: plan.givens }) }}
        </p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("np.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="t('np.sheet.title')" :label="t('np.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p v-if="input.instructions" class="notes">
            {{ t("np.sheet.how", { size: plan.size, box: boxText }) }}
            <template v-if="plan.marks.length">{{ t("np.sheet.howCode") }}</template>
          </p>
          <SudokuGrid :plan="plan" :cell="layout.cell" :mark-style="input.markStyle" :rtl="rtl" />
          <div v-if="plan.marks.length" class="code">
            <b>{{ t("np.sheet.code") }}</b>
            <div class="boxes" dir="ltr">
              <div v-for="m in plan.marks" :key="m.label" class="slot">
                <span class="box" :style="{ width: mm(layout.box), height: mm(layout.box * 1.15) }" />
                <small>{{ m.label }}</small>
              </div>
            </div>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="t('np.sheet.keyTitle')" :label="t('np.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <SudokuGrid :plan="plan" :cell="layout.keyCell" solution :mark-style="input.markStyle" :rtl="rtl" />
          <p v-if="plan.code" class="answer">
            <b>{{ t("np.sheet.codeIs") }}</b>&nbsp;<b dir="ltr" class="big">{{ plan.code }}</b>&nbsp;
            <span dir="ltr">({{ plan.marks.map((m) => `${m.label}=${m.digit}`).join(", ") }})</span>
          </p>
          <p class="hint-small">{{ t("np.sheet.keyHow") }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: -8px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.notes {
  align-self: stretch;
  text-align: center;
}
.code {
  display: flex;
  align-items: center;
  gap: 4mm;
  font-size: 1.2em;
}
.boxes {
  display: flex;
  gap: 2.5mm;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5mm;
}
.box {
  display: block;
  border: 0.45mm solid #000;
}
.slot small {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 0.75em;
}
.answer {
  font-size: 1.15em;
}
.answer .big {
  font-size: 1.3em;
  letter-spacing: 0.08em;
}
.hint-small {
  font-size: 0.85em;
  color: #444;
}
</style>
