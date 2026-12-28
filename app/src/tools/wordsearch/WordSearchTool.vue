<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import WordGrid from "./WordGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planWordSearch, WORDSEARCH_DEFAULTS as DEFAULTS } from "./wordsearch.js";
import { wordSearchDefaults } from "./defaults.js";
import PhoneOption from "../../components/PhoneOption.vue";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.wordsearch.v1", () => wordSearchDefaults(lang.value));

usePageSize(() => s.paper);

// A station kept only its message (older ready games): its words follow the
// message's language, not the studio's, and leave out the message's own words.
if (props.settingsKey) {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(props.settingsKey) || "{}") || {};
  } catch {
    // unreadable: the defaults stand
  }
  if (!stored.words && stored.message) {
    const msgLang = sheetLang(stored.message, lang.value === "es" ? "es" : "en");
    const inMessage = stored.message.toLowerCase();
    s.words = DEFAULTS[msgLang].words.split("\n").filter((w) => !inMessage.includes(w.toLowerCase())).join("\n");
  }
}

const plan = computed(() =>
  planWordSearch({
    words: input.words,
    message: input.message,
    level: input.level,
    rows: parseInt(input.rows, 10) || 0,
    cols: parseInt(input.cols, 10) || 0,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    ui: lang.value,
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const frame = computed(() => sheetGeometry(input.paper));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The sheet speaks the puzzle's language (Hebrew, Spanish or English).
const puzzleLang = computed(() => (ok.value ? plan.value.lang : lang.value === "he" ? "he" : lang.value === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(puzzleLang.value, key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);

// The word list, in alphabetical order so it doesn't hint at positions.
const wordList = computed(() =>
  ok.value ? [...plan.value.words].sort((a, b) => a.localeCompare(b, puzzleLang.value)) : [],
);

// Layout: title, grid, then the instructions and the word list in columns.
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.55;
  const listCols = f.paper === "A6" ? 2 : f.paper === "A5" ? 3 : 4;
  const listRows = Math.ceil(wordList.value.length / listCols);
  const notes = input.instructions ? 2 * lineMm + 2 : 0;
  const top = titleMm.value + f.mark + 4;
  const below = notes + listRows * lineMm + 8;
  const availW = f.frameW - 2 * f.mark;
  const availH = f.frameH - top - below - f.mark;
  const cell = ok.value ? Math.min(18, availW / plan.value.cols, availH / plan.value.rows) : 10;
  return { textPt, lineMm, listCols, top, cell, gridW: ok.value ? cell * plan.value.cols : 0 };
});

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && layout.value.cell < 6) list.push({ level: "warning", code: "ws-small-cells", cell: layout.value.cell.toFixed(1) });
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
        <h1>{{ t("ws.title") }}</h1>
        <p class="sub">{{ t("ws.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="ws-words">{{ t("ws.words") }}</label>
        <textarea id="ws-words" v-model="s.words" dir="auto" />
        <p class="hint">{{ t("ws.wordsHint") }}</p>
      </div>

      <div>
        <label for="ws-msg">{{ t("ws.message") }}</label>
        <input id="ws-msg" type="text" dir="auto" v-model="s.message" />
        <p class="hint">{{ t("ws.messageHint") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ws-level">{{ t("ws.level") }}</label>
          <select id="ws-level" v-model="s.level">
            <option value="easy">{{ t("ws.easy") }}</option>
            <option value="medium">{{ t("ws.medium") }}</option>
            <option value="hard">{{ t("ws.hard") }}</option>
          </select>
        </div>
        <div>
          <label for="ws-paper">{{ t("ws.paper") }}</label>
          <select id="ws-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="ws-rows">{{ t("ws.rows") }}</label>
          <input id="ws-rows" type="number" min="3" max="18" step="1" :placeholder="t('grille.auto')" v-model="s.rows" />
        </div>
        <div>
          <label for="ws-cols">{{ t("ws.cols") }}</label>
          <input id="ws-cols" type="number" min="3" max="18" step="1" :placeholder="t('grille.auto')" v-model="s.cols" />
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.gridLines" /> {{ t("ws.gridLines") }}</label>
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("ws.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ws.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">
          {{ t("ws.summary", { words: plan.placements.length, rows: plan.rows, cols: plan.cols, letters: plan.freeCells.length }) }}
        </p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("ws.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('ws.sheet.title')" :label="t('ws.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <WordGrid :plan="plan" :cell="layout.cell" :lines="input.gridLines" class="grid" />
          <p v-if="input.instructions" class="notes" :style="{ maxWidth: mm(Math.max(layout.gridW, 120)) }">
            {{ sheetT(plan.message ? "ws.sheet.howMessage" : "ws.sheet.how") }}
          </p>
          <ul class="list" :style="{ columnCount: layout.listCols, lineHeight: mm(layout.lineMm) }">
            <li v-for="w in wordList" :key="w">{{ w }}</li>
          </ul>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('ws.sheet.keyTitle')" :label="t('ws.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <WordGrid :plan="plan" :cell="layout.cell" :lines="input.gridLines" solution class="grid" />
          <p v-if="plan.message"><strong>{{ sheetT("ws.sheet.message") }}</strong> {{ input.message.trim() }}</p>
          <p v-if="plan.message" class="hint-small">{{ sheetT("ws.sheet.keyHow") }}</p>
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
.notes {
  margin: 0;
  text-align: center;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  column-gap: 8mm;
  font-weight: 700;
}
.hint-small {
  margin: 0;
  font-size: 0.85em;
  color: #444;
}
</style>
