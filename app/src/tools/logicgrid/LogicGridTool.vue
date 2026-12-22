<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import LogicGrid from "./LogicGrid.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { gridSize, parseCategories, planLogicGrid } from "./logicgrid.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: {
    categories: `מטפסים: נועה, איתי, מאיה, עומר
מסלול: רכס הגמל, קיר השקיעה, סדק הנשר, גשר הסלע
צבע חבל: אדום, כחול, ירוק, צהוב
שעת יציאה: 7:00, 8:00, 9:00, 10:00`,
  },
  en: {
    categories: `Climber: Noa, Itai, Maya, Omer
Route: Camel Ridge, Sunset Wall, Eagle Crack, Rock Bridge
Rope colour: Red, Blue, Green, Yellow
Start time: 7:00, 8:00, 9:00, 10:00`,
  },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.logic-grid.v1", () => ({
  ...DEFAULTS[lang.value],
  ordered: 3,
  level: "medium",
  answer: "code",
  askItem: 0,
  askCat: 1,
  codeCat: 1,
  paper: "A4",
  instructions: true,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper);

// For the form's menus, follow what is typed right away.
const formCats = computed(() => parseCategories(s.categories));

const plan = computed(() =>
  planLogicGrid({
    categories: input.categories,
    ordered: input.ordered,
    level: input.level,
    answer: input.answer,
    askItem: input.askItem,
    askCat: input.askCat,
    codeCat: input.codeCat,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const frame = computed(() => sheetGeometry(input.paper));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetLang = computed(() => (rtl.value ? "he" : "en"));
const sheetT = (key, params) => tIn(sheetLang.value, key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);

const cat0 = computed(() => plan.value.cats?.[0]?.name || "");
const answer = computed(() => (ok.value ? plan.value.answer : null));
const subjects = computed(() => (ok.value ? plan.value.cats[0].items.join(", ") : ""));
const codeItems = computed(() => (answer.value?.type === "code" ? plan.value.cats[answer.value.cat].items : []));
const needed = computed(() => (ok.value ? plan.value.clues.filter((c) => c.needed).length : 0));

// The largest cell size (mm) that lets the grid fit in w × h, with labels at `font` mm.
function fitGrid(w, h, font, max = 9) {
  const p = plan.value;
  const base = gridSize(p, 0, font);
  const blocks = (p.m - 1) * p.n;
  return Math.min(max, (w - base.W) / blocks, (h - base.H) / blocks);
}

// Layout: instructions, clues, the question or code, then the grid. When the
// grid would come out too small under the clues it gets a page of its own.
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt * 0.85;
  const lineMm = textPt * PT_TO_MM * 1.45;
  const top = titleMm.value + f.mark + 3;
  const availW = f.frameW - 2 * f.mark;
  const availH = f.frameH - top - f.mark - 2;
  if (!ok.value) return { textPt, lineMm, top, cell: 0, font: 0, apart: false };
  const cpl = availW / (textPt * PT_TO_MM * 0.5);
  const lines = (text) => Math.ceil((text.length + 4) / cpl);
  let textH = (plan.value.clues.reduce((n, c) => n + lines(c.text[sheetLang.value]), 0) + 1.6) * lineMm + 4;
  if (input.instructions) textH += lines(sheetT("lg.sheet.how", { cat0: cat0.value })) * lineMm + 3;
  if (answer.value?.type === "question") textH += 2 * lineMm + 3;
  if (answer.value?.type === "code") textH += 4 * lineMm + 16;
  let font = textPt * PT_TO_MM * 0.85;
  let cell = fitGrid(availW, availH - textH, font);
  let apart = false;
  if (cell < 5) {
    apart = true;
    cell = fitGrid(availW, availH, font, 12);
    if (cell < 5) {
      font *= 0.8;
      cell = fitGrid(availW, availH, font, 12);
    }
  }
  // The answer key: the table, the answer and the clues, then a grid with ticks.
  const keyText = (plan.value.n + 1) * lineMm * 1.2 + (plan.value.clues.length + 3) * lineMm + 12;
  const keyCell = fitGrid(availW, availH - keyText, font * 0.85, 7);
  return { textPt, lineMm, top, cell, font, apart, keyCell, keyFont: font * 0.85 };
});

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && layout.value.cell < 4.5) list.push({ level: "warning", code: "lg-small-cells", cell: layout.value.cell.toFixed(1) });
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
        <h1>{{ t("lg.title") }}</h1>
        <p class="sub">{{ t("lg.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="lg-cats">{{ t("lg.categories") }}</label>
        <textarea id="lg-cats" v-model="s.categories" dir="auto" />
        <p class="hint">{{ t("lg.categoriesHint") }}</p>
      </div>

      <div>
        <label for="lg-ordered">{{ t("lg.ordered") }}</label>
        <select id="lg-ordered" v-model.number="s.ordered">
          <option :value="-1">{{ t("lg.orderedNone") }}</option>
          <option v-for="(c, i) in formCats" :key="i" :value="i">{{ c.name || i + 1 }}</option>
        </select>
        <p class="hint">{{ t("lg.orderedHint") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="lg-level">{{ t("lg.level") }}</label>
          <select id="lg-level" v-model="s.level">
            <option value="easy">{{ t("lg.easy") }}</option>
            <option value="medium">{{ t("lg.medium") }}</option>
            <option value="hard">{{ t("lg.hard") }}</option>
          </select>
        </div>
        <div>
          <label for="lg-paper">{{ t("lg.paper") }}</label>
          <select id="lg-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="lg-answer">{{ t("lg.answer") }}</label>
        <select id="lg-answer" v-model="s.answer">
          <option value="none">{{ t("lg.answerNone") }}</option>
          <option value="question">{{ t("lg.answerQuestion") }}</option>
          <option value="code">{{ t("lg.answerCode") }}</option>
        </select>
      </div>

      <div class="row" v-if="s.answer === 'question'">
        <div>
          <label for="lg-ask-item">{{ t("lg.askItem") }}</label>
          <select id="lg-ask-item" v-model.number="s.askItem">
            <option v-for="(it, i) in formCats[0]?.items || []" :key="i" :value="i">{{ it }}</option>
          </select>
        </div>
        <div>
          <label for="lg-ask-cat">{{ t("lg.askCat") }}</label>
          <select id="lg-ask-cat" v-model.number="s.askCat">
            <option v-for="(c, i) in formCats.slice(1)" :key="i" :value="i + 1">{{ c.name || i + 2 }}</option>
          </select>
        </div>
      </div>

      <div v-if="s.answer === 'code'">
        <label for="lg-code-cat">{{ t("lg.codeCat") }}</label>
        <select id="lg-code-cat" v-model.number="s.codeCat">
          <option v-for="(c, i) in formCats.slice(1)" :key="i" :value="i + 1">{{ c.name || i + 2 }}</option>
        </select>
        <p class="hint">{{ t("lg.codeHint", { cat0: formCats[0]?.name || "", cat: formCats[s.codeCat]?.name || "" }) }}</p>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("lg.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("lg.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("lg.summary", { clues: plan.clues.length, needed, n: plan.n, m: plan.m }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("lg.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('lg.sheet.title')" :label="t('lg.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p v-if="input.instructions" class="notes">{{ sheetT("lg.sheet.how", { cat0 }) }}</p>
          <section class="clues">
            <h3>{{ sheetT("lg.sheet.clues") }}</h3>
            <ol :style="{ lineHeight: 1.45 }">
              <li v-for="c in plan.clues" :key="c.number">{{ c.text[sheetLang] }}</li>
            </ol>
          </section>
          <p v-if="answer?.type === 'question'" class="question">
            <b>{{ sheetT("lg.sheet.question", { item: plan.cats[0].items[answer.item], cat: plan.cats[answer.cat].name }) }}</b>
            <span class="blank" />
          </p>
          <div v-if="answer?.type === 'code'" class="code">
            <p>{{ sheetT("lg.sheet.code", { subjects, cat: plan.cats[answer.cat].name }) }}</p>
            <p class="numbered">
              <span v-for="(it, i) in codeItems" :key="i"><b>{{ i + 1 }}</b> {{ it }}</span>
            </p>
            <div class="boxes" dir="ltr">
              <div v-for="(who, i) in plan.cats[0].items" :key="i" class="slot">
                <span class="box" />
                <small>{{ who }}</small>
              </div>
            </div>
          </div>
          <LogicGrid v-if="!layout.apart" :plan="plan" :cell="layout.cell" :font="layout.font" class="grid" />
        </div>
      </PrintSheet>

      <PrintSheet v-if="layout.apart" :geo="frame" :dir="sheetDir" :title="sheetT('lg.sheet.title')" :label="t('lg.pageGrid')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <LogicGrid :plan="plan" :cell="layout.cell" :font="layout.font" class="grid" />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('lg.sheet.keyTitle')" :label="t('lg.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <table class="solution">
            <thead>
              <tr><th v-for="(c, i) in plan.cats" :key="i">{{ c.name }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(row, sIdx) in plan.solution" :key="sIdx">
                <td v-for="(item, c) in row" :key="c">{{ plan.cats[c].items[item] }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="answer?.type === 'question'" class="answer">
            {{ sheetT("lg.sheet.question", { item: plan.cats[0].items[answer.item], cat: plan.cats[answer.cat].name }) }}
            <b>{{ answer.value }}</b>
          </p>
          <p v-if="answer?.type === 'code'" class="answer">{{ sheetT("lg.sheet.codeIs") }} <b dir="ltr">{{ answer.value }}</b></p>
          <section class="clues small">
            <h3>{{ sheetT("lg.sheet.keyClues") }}</h3>
            <ol>
              <li v-for="c in plan.clues" :key="c.number" :class="{ extra: !c.needed }">
                {{ c.text[sheetLang] }} <span v-if="!c.needed">{{ sheetT("lg.sheet.extra") }}</span>
              </li>
            </ol>
            <p class="note">{{ sheetT("lg.sheet.keyNote") }}</p>
          </section>
          <LogicGrid v-if="layout.keyCell >= 3.5" :plan="plan" :cell="layout.keyCell" :font="layout.keyFont" solution class="grid" />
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
  align-self: stretch;
}
.clues {
  align-self: stretch;
}
.clues h3 {
  margin: 0 0 1mm;
  font-size: 1.1em;
  border-bottom: 0.3mm solid #444;
}
.clues ol {
  margin: 0;
  padding-inline-start: 7mm;
}
.clues.small {
  font-size: 0.85em;
}
.clues .extra {
  color: #666;
}
.clues .note {
  margin-top: 1mm;
  font-size: 0.9em;
  color: #444;
}
.question {
  align-self: stretch;
  display: flex;
  align-items: baseline;
  gap: 3mm;
}
.blank {
  flex: 1;
  max-width: 60mm;
  border-bottom: 0.3mm solid #000;
}
.code {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5mm;
}
.code > p:first-child {
  align-self: stretch;
}
.numbered {
  display: flex;
  flex-wrap: wrap;
  gap: 1mm 5mm;
  justify-content: center;
}
.boxes {
  display: flex;
  gap: 2mm;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5mm;
  min-width: 11mm;
}
.slot small {
  font-size: 0.75em;
}
.box {
  width: 10mm;
  height: 11mm;
  border: 0.4mm solid #000;
}
.solution {
  border-collapse: collapse;
}
.solution th,
.solution td {
  border: 0.3mm solid #000;
  padding: 1mm 3mm;
  text-align: center;
}
.solution th {
  background: #e6e6e6;
}
.answer {
  font-size: 1.1em;
}
</style>
