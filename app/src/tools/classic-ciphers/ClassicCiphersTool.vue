<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import CipherCells from "./CipherCells.vue";
import KeyTable from "./KeyTable.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { ALPHABETS, cellWidth, chunkTable, fitCells, METHODS, planCiphers } from "./ciphers.js";
import { classicCiphersDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.classic-ciphers.v1", () => classicCiphersDefaults(lang.value));

usePageSize(() => s.paper, () => !!s.landscape);

const plan = computed(() => planCiphers({ message: input.message, method: input.method, shift: input.shift, ui: lang.value }));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The sheet speaks the message's language (Hebrew, Spanish or English).
const sheetLang = computed(() => (ok.value ? plan.value.script : lang.value === "he" ? "he" : lang.value === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(sheetLang.value, key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);

// The largest shift: one less than the alphabet (25 in English, 26 in Spanish, 21 in Hebrew: 22 letters).
const maxShift = computed(() => ALPHABETS[plan.value.script || "en"].length - 1);
const shownShift = computed(() => {
  const n = maxShift.value + 1;
  return ((((parseInt(input.shift, 10) || 0) % n) + n) % n);
});
const sheetTitle = computed(() => input.title.trim() || sheetT("cc.sheet.title." + plan.value.method));
const hintText = computed(() => sheetT("cc.sheet.hint." + plan.value.method, { shift: shownShift.value }));
const codeLabel = computed(() => sheetT(plan.value.numeric ? "cc.sheet.value" : "cc.sheet.code"));
const showSums = computed(() => plan.value.numeric && input.sums);
// The answer as the players would write it, letter by letter (finals restored).
const answerLetters = computed(() => (ok.value ? plan.value.decoded.split(/\s+/).map((w) => [...w]) : []));

// Layout: the cells as large as fit, the hint and key table at the bottom.
const layout = computed(() => {
  const f = frame.value;
  const W = f.frameW - 2 * f.mark;
  const top = titleMm.value + f.mark + 4;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.45;
  const keyPt = f.maxPt;
  const keyEm = keyPt * PT_TO_MM;
  const table = plan.value.table || [];
  const longest = Math.max(1, ...table.map((r) => String(r.code).length));
  const colEm = Math.max(1.55, 0.6 * longest + 0.5);
  const maxCols = Math.floor((W / keyEm - 3.5) / colEm);
  const chunks = chunkTable(table, maxCols);
  const keyH = chunks.length * 2 * keyEm * 1.55 + (chunks.length - 1) * keyEm * 0.5;
  const onSheet = input.help === "table";
  const notesH = lineMm * (input.help === "none" ? 1 : 2.2) + 3;
  const availH = f.frameH - top - f.mark - notesH - (onSheet ? keyH + 5 : 0);
  const cellW = cellWidth(table);
  const maxPt = f.maxPt * 2;
  const words = plan.value.words || [];
  const sums = showSums.value ? plan.value.wordSums : null;
  const pt = fitCells({ words, cellW, sums, width: W, height: availH, maxPt, ptToMm: PT_TO_MM });

  // The answer key: its text lines and the table, then the cells as large as fit.
  const textEm = textPt * PT_TO_MM;
  const lines = (text) => Math.max(1, Math.ceil(([...text].length * 0.5 * textEm) / W));
  let keyLines = lines(input.message) + 2;
  if (plan.value.numeric) keyLines += 1.6 + lines(plan.value.decoded + " = 0000".repeat(words.length));
  const answerH = f.frameH - top - f.mark - keyLines * lineMm - 5 * 4 - keyH - 4;
  const answerPt = fitCells({ words, cellW, sums, width: W, height: answerH, maxPt: Math.min(pt, f.maxPt * 1.4), ptToMm: PT_TO_MM });
  return { W, top, textPt, keyPt, chunks, cellW, pt, maxPt, answerPt };
});


const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && layout.value.pt < frame.value.maxPt * 0.9) list.push({ level: "warning", code: "cc-too-small" });
  else if (ok.value && layout.value.pt < layout.value.maxPt * 0.6) list.push({ level: "info", code: "cc-shrunk" });
  return list;
});
const warnings = computed(() => problems.value.filter((p) => p.level !== "info"));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("cc.title") }}</h1>
        <p class="sub">{{ t("cc.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="cc-msg">{{ t("cc.message") }}</label>
        <textarea id="cc-msg" v-model="s.message" dir="auto" class="short" />
      </div>

      <div class="row">
        <div>
          <label for="cc-method">{{ t("cc.method") }}</label>
          <select id="cc-method" v-model="s.method">
            <option v-for="m in METHODS" :key="m" :value="m">{{ t("cc.m." + m) }}</option>
          </select>
        </div>
        <div v-if="s.method === 'caesar'" class="narrow">
          <label for="cc-shift">{{ t("cc.shift") }}</label>
          <input id="cc-shift" type="number" :max="maxShift" min="1" step="1" v-model.number="s.shift" />
        </div>
      </div>

      <div>
        <label for="cc-help">{{ t("cc.help") }}</label>
        <select id="cc-help" v-model="s.help">
          <option value="table">{{ t("cc.helpTable") }}</option>
          <option value="name">{{ t("cc.helpName") }}</option>
          <option value="none">{{ t("cc.helpNone") }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="cc-title">{{ t("cc.sheetTitle") }}</label>
          <input id="cc-title" type="text" dir="auto" v-model="s.title" :placeholder="t('cc.sheetTitleHint')" />
        </div>
        <div>
          <label for="cc-paper">{{ t("cc.paper") }}</label>
          <select id="cc-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">

        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label v-if="s.method === 'numbers' || s.method === 'gematria'"><input type="checkbox" v-model="s.sums" /> {{ t("cc.sums") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("cc.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("cc.summary", { letters: plan.letters, words: plan.words.length }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("cc.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetTitle" :label="t('cc.pageSheet')">
        <div class="body" :style="{ top: mm(layout.top), bottom: mm(frame.mark), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <CipherCells :words="plan.words" :cell-w="layout.cellW" :size-pt="layout.pt" :dir="sheetDir" :sums="showSums ? plan.wordSums : null" />
          <div class="foot">
            <p class="notes">
              {{ sheetT("cc.sheet.how") }}
              <template v-if="input.help === 'name'"><br />{{ hintText }}</template>
            </p>
            <KeyTable
              v-if="input.help === 'table'"
              :chunks="layout.chunks" :size-pt="layout.keyPt" :dir="sheetDir"
              :plain-label="sheetT('cc.sheet.plain')" :code-label="codeLabel"
            />
          </div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('cc.sheet.keyTitle')" :label="t('cc.pageKey')"
      >
        <div class="body answer" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="rows"><strong>{{ sheetT("cc.sheet.message") }}</strong> {{ input.message.trim() }}</p>
          <p><strong>{{ sheetT("cc.sheet.method") }}</strong> {{ sheetT("cc.sheet.methodName." + plan.method, { shift: shownShift }) }}</p>
          <template v-if="plan.numeric">
            <p>
              <strong>{{ sheetT("cc.sheet.lock") }}</strong> <span class="lock"><bdi>{{ plan.total }}</bdi></span>
            </p>
            <p v-if="plan.words.length > 1">
              <strong>{{ sheetT("cc.sheet.wordSums") }}</strong>
              <template v-for="(n, i) in plan.wordSums" :key="i">{{ i ? " · " : " " }}<bdi>{{ answerLetters[i].join("") }} = {{ n }}</bdi></template>
            </p>
          </template>
          <CipherCells
            :words="plan.words" :cell-w="layout.cellW" :size-pt="layout.answerPt" :dir="sheetDir"
            :sums="showSums ? plan.wordSums : null" solution :letters="answerLetters"
          />
          <p><strong>{{ sheetT("cc.sheet.mapping") }}</strong></p>
          <KeyTable :chunks="layout.chunks" :size-pt="layout.keyPt" :dir="sheetDir" :plain-label="sheetT('cc.sheet.plain')" :code-label="codeLabel" />
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.rows {
  white-space: pre-line;
}
.panel textarea.short {
  min-height: 80px;
}
.narrow {
  flex: 0 0 90px !important;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 3mm;
}
.notes {
  margin: 0;
  text-align: center;
  line-height: 1.45;
}
.answer p {
  margin: 0;
}
.lock {
  font-size: 1.6em;
  font-weight: 700;
  letter-spacing: 0.05em;
}
</style>
