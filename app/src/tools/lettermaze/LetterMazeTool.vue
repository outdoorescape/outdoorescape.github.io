<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import MazeGrid from "./MazeGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planLetterMaze } from "./maze.js";
import { letterMazeDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.letter-maze.v1", () => letterMazeDefaults(lang.value));

usePageSize(() => s.paper);

const frame = computed(() => sheetGeometry(input.paper));
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);

// The page area for the maze (mm), so the automatic size follows the page's shape.
const area = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.5;
  const top = titleMm.value + f.mark + 4;
  const notes = input.instructions ? 2 * lineMm + 3 : 0;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - notes - 4;
  // The answer key always has two lines (message and legend) above the maze.
  const keyH = f.frameH - top - f.mark - (2 * lineMm + 3) - 4;
  return { textPt, lineMm, top, w, h, keyH };
});

const plan = computed(() =>
  planLetterMaze({
    message: input.message,
    rows: parseInt(input.rows, 10) || 0,
    cols: parseInt(input.cols, 10) || 0,
    aspect: Math.max(0.6, Math.min(2, (area.value.h - 16) / area.value.w)),
    level: input.level,
    decoys: input.decoys,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    ui: lang.value,
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The sheet speaks the message's language (Hebrew, Spanish or English).
const sheetLang = computed(() => (ok.value ? plan.value.lang : lang.value === "he" ? "he" : lang.value === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(sheetLang.value, key, params);

// The cell size: the maze plus room above and below for "start" and "finish".
const layout = computed(() => {
  const { w, h } = area.value;
  if (!ok.value) return { cell: 0, pad: 0 };
  const label = 5.5;
  // h = rows·cell + 2·(0.7·cell + label)
  const fit = (height) => Math.min(16, w / plan.value.cols, (height - 2 * label) / (plan.value.rows + 1.4));
  const cell = fit(h);
  const keyCell = fit(area.value.keyH);
  return { cell, pad: cell * 0.7 + label, keyCell, keyPad: keyCell * 0.7 + label };
});

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && layout.value.cell < 6) list.push({ level: "warning", code: "lm-small-cells", cell: layout.value.cell.toFixed(1) });
  return list;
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
        <h1>{{ t("lm.title") }}</h1>
        <p class="sub">{{ t("lm.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="lm-msg">{{ t("lm.message") }}</label>
        <input id="lm-msg" type="text" dir="auto" v-model="s.message" />
        <p class="hint">{{ t("lm.messageHint") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="lm-level">{{ t("lm.level") }}</label>
          <select id="lm-level" v-model="s.level">
            <option value="easy">{{ t("lm.easy") }}</option>
            <option value="medium">{{ t("lm.medium") }}</option>
            <option value="hard">{{ t("lm.hard") }}</option>
          </select>
        </div>
        <div>
          <label for="lm-paper">{{ t("lm.paper") }}</label>
          <select id="lm-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="lm-rows">{{ t("lm.rows") }}</label>
          <input id="lm-rows" type="number" min="2" max="40" step="1" :placeholder="t('grille.auto')" v-model="s.rows" />
        </div>
        <div>
          <label for="lm-cols">{{ t("lm.cols") }}</label>
          <input id="lm-cols" type="number" min="2" max="40" step="1" :placeholder="t('grille.auto')" v-model="s.cols" />
        </div>
      </div>

      <div>
        <label for="lm-decoys">{{ t("lm.decoys") }}</label>
        <select id="lm-decoys" v-model="s.decoys">
          <option value="everywhere">{{ t("lm.decoysEverywhere") }}</option>
          <option value="near">{{ t("lm.decoysNear") }}</option>
          <option value="none">{{ t("lm.decoysNone") }}</option>
        </select>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("lm.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("lm.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("lm.summary", { rows: plan.rows, cols: plan.cols, path: plan.path.length, letters: plan.slots.length }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("lm.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('lm.sheet.title')" :label="t('lm.pagePuzzle')">
        <div class="body" :style="{ top: mm(area.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${area.textPt}pt` }">
          <p v-if="input.instructions" class="notes">{{ sheetT("lm.sheet.how") }}</p>
          <MazeGrid
            :plan="plan" :cell="layout.cell" :pad="layout.pad"
            :start-label="sheetT('lm.sheet.start')" :finish-label="sheetT('lm.sheet.finish')"
          />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('lm.sheet.keyTitle')" :label="t('lm.pageKey')"
      >
        <div class="body" :style="{ top: mm(area.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${area.textPt}pt` }">
          <p><b>{{ sheetT("lm.sheet.message") }}</b> {{ input.message.trim() }}</p>
          <p class="hint-small">{{ sheetT("lm.sheet.keyHow") }}</p>
          <MazeGrid
            :plan="plan" :cell="layout.keyCell" :pad="layout.keyPad"
            :start-label="sheetT('lm.sheet.start')" :finish-label="sheetT('lm.sheet.finish')"
            solution
          />
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.notes {
  text-align: center;
}
.hint-small {
  font-size: 0.85em;
  color: #444;
}
</style>
