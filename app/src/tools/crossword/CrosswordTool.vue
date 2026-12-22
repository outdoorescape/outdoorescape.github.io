<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import CrosswordGrid from "./CrosswordGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { parseEntries, planCrossword } from "./crossword.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: {
    entries: `גמל - ספינת המדבר
דיונה - גבעת חול שהרוח מזיזה
נחש - זוחל בלי רגליים
שיטה - עץ מדבר קוצני
מכתש - בור ענק בנגב, כמו רמון
מצפן - מראה איפה הצפון
ואדי - אפיק נחל יבש
לטאה - זוחל קטן שמתחמם על הסלעים`,
    secret: "מים",
  },
  en: {
    entries: `CAMEL - Ship of the desert
OASIS - Green spot with water in the desert
DUNE - Hill of sand the wind moves
SCORPION - Desert creature with a stinging tail
ACACIA - Thorny desert tree
CANYON - Deep valley cut by a river
COMPASS - Shows which way is north
WADI - Dry riverbed that floods in winter
LIZARD - Small reptile basking on rocks`,
    secret: "SAND",
  },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.crossword.v1", () => ({
  ...DEFAULTS[lang.value],
  title: "",
  letterCounts: true,
  secretBoxes: true,
  paper: "A4",
  answerKey: true,
  seed: 1,
}));

usePageSize(() => s.paper);

const entries = computed(() => parseEntries(input.entries));
const plan = computed(() =>
  planCrossword({ entries: entries.value, secret: input.secret, seed: Math.max(1, parseInt(input.seed, 10) || 1) }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const frame = computed(() => sheetGeometry(input.paper));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const title = computed(() => input.title.trim() || sheetT("cw.sheet.title"));

const across = computed(() => (ok.value ? plan.value.words.filter((w) => w.dir === "across").sort((a, b) => a.number - b.number) : []));
const down = computed(() => (ok.value ? plan.value.words.filter((w) => w.dir === "down").sort((a, b) => a.number - b.number) : []));

// Layout: grid, secret boxes, then the clues in two columns. When the clues
// don't fit under the grid they go on a page of their own.
const layout = computed(() => {
  const f = frame.value;
  const pt = f.maxPt * 0.85;
  const lineMm = pt * PT_TO_MM * 1.5;
  const top = titleMm.value + f.mark + 4;
  const availW = f.frameW - 2 * f.mark;
  const availH = f.frameH - top - f.mark - 2;
  const secretH = input.secretBoxes && plan.value.secret?.length ? 16 : 0;
  // A clue of about 30 characters per line in a half-page column.
  const charsPerLine = (availW / 2 - 6) / (pt * PT_TO_MM * 0.5);
  const clueLines = (list) => list.reduce((n, w) => n + Math.ceil(((w.clue || "").length + 8) / charsPerLine), 0) + 1.5;
  const cluesH = Math.max(clueLines(across.value), clueLines(down.value)) * lineMm + 4;
  const rows = plan.value.rows || 1;
  const cols = plan.value.cols || 1;
  let cell = Math.min(12, availW / cols, (availH - secretH - cluesH - 6) / rows);
  let cluesApart = false;
  if (cell < 7) {
    cluesApart = true;
    cell = Math.min(14, availW / cols, (availH - secretH - 4) / rows);
  }
  return { pt, top, cell, cluesApart, secretH };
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
        <h1>{{ t("cw.title") }}</h1>
        <p class="sub">{{ t("cw.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="cw-entries">{{ t("cw.entries") }}</label>
        <textarea id="cw-entries" v-model="s.entries" dir="auto" />
        <p class="hint">{{ t("cw.entriesHint") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="cw-secret">{{ t("cw.secret") }}</label>
          <input id="cw-secret" type="text" dir="auto" v-model="s.secret" />
        </div>
        <div>
          <label for="cw-paper">{{ t("cw.paper") }}</label>
          <select id="cw-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="cw-title">{{ t("cw.sheetTitle") }}</label>
        <input id="cw-title" type="text" dir="auto" v-model="s.title" :placeholder="t('cw.sheetTitleHint')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.letterCounts" /> {{ t("cw.letterCounts") }}</label>
        <label><input type="checkbox" v-model="s.secretBoxes" /> {{ t("cw.secretBoxes") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("cw.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("cw.summary", { words: plan.words.length, rows: plan.rows, cols: plan.cols, marks: plan.marks.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("cw.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="title" :label="t('cw.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.pt}pt` }">
          <CrosswordGrid :plan="plan" :cell="layout.cell" class="grid" />
          <div v-if="layout.secretH" class="secret">
            <span>{{ sheetT("cw.sheet.secret") }}</span>
            <div class="boxes">
              <span v-for="(_, i) in plan.secret" :key="i" class="box"><small>{{ i + 1 }}</small></span>
            </div>
          </div>
          <div v-if="!layout.cluesApart" class="clues">
            <section>
              <h3>{{ sheetT("cw.sheet.across") }}</h3>
              <p v-for="w in across" :key="w.number"><b>{{ w.number }}.</b> {{ w.clue }}<span v-if="input.letterCounts"> ({{ w.length }})</span></p>
            </section>
            <section>
              <h3>{{ sheetT("cw.sheet.down") }}</h3>
              <p v-for="w in down" :key="w.number"><b>{{ w.number }}.</b> {{ w.clue }}<span v-if="input.letterCounts"> ({{ w.length }})</span></p>
            </section>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="layout.cluesApart" :geo="frame" :dir="sheetDir" :title="sheetT('cw.sheet.cluesTitle')" :label="t('cw.pageClues')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.pt}pt` }">
          <div class="clues">
            <section>
              <h3>{{ sheetT("cw.sheet.across") }}</h3>
              <p v-for="w in across" :key="w.number"><b>{{ w.number }}.</b> {{ w.clue }}<span v-if="input.letterCounts"> ({{ w.length }})</span></p>
            </section>
            <section>
              <h3>{{ sheetT("cw.sheet.down") }}</h3>
              <p v-for="w in down" :key="w.number"><b>{{ w.number }}.</b> {{ w.clue }}<span v-if="input.letterCounts"> ({{ w.length }})</span></p>
            </section>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('cw.sheet.keyTitle')" :label="t('cw.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.pt}pt` }">
          <CrosswordGrid :plan="plan" :cell="layout.cell" solution class="grid" />
          <p v-if="plan.secret.length"><b>{{ sheetT("cw.sheet.secretIs") }}</b> {{ input.secret.trim() }}</p>
          <p v-if="plan.left.length">{{ sheetT("cw.sheet.leftOut", { words: plan.left.join(", ") }) }}</p>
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
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body > p {
  margin: 0;
}
.secret {
  display: flex;
  align-items: center;
  gap: 3mm;
  font-weight: 700;
}
.boxes {
  display: flex;
  gap: 1.5mm;
}
.box {
  position: relative;
  width: 9mm;
  height: 9mm;
  border: 0.35mm solid #000;
  background: #d9d9d9;
}
.box small {
  position: absolute;
  bottom: 0.4mm;
  inset-inline-end: 0.8mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 6pt;
  font-weight: bold;
}
.clues {
  align-self: stretch;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8mm;
}
.clues h3 {
  margin: 0 0 1.5mm;
  font-size: 1.15em;
  border-bottom: 0.3mm solid #444;
}
.clues p {
  margin: 0 0 1mm;
  line-height: 1.35;
}
</style>
