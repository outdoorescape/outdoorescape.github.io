<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { blanks, checkGuide } from "./guidebook.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: {
    book: "מפת הפארק",
    questions: "2 | החיה שבסמל הפארק | עז\n3 | הצבע של השביל הקצר | ירוק\n5 | מה זורם ליד החניון | נחל",
    word: "עין",
    final: "מצאו במפה את המילה שגיליתם. כמה דקות הליכה ממנה לחניון?",
    message: "35",
  },
  en: {
    book: "the park map",
    questions: "2 | The bird on the park's emblem | Owl\n3 | The colour of the short trail | Amber\n5 | The animal on the trail markers | Kestrel",
    word: "OAK",
    final: "Find the word you got on the map. How many minutes' walk is it from the car park?",
    message: "35",
  },
};

const { s, input, reset, flush } = useToolSettings(props.settingsKey || "outdoorescape.guidebook.v1", () => ({
  ...DEFAULTS[lang.value],
  heading: "",
  mode: "first", // first: first letters spell a word | answers: the answers are the code
  outro: "",
  showBlanks: true,
  answerKey: true,
  paper: "A5",
}));
usePageSize(() => s.paper);

const check = computed(() =>
  checkGuide({ questions: input.questions, mode: input.mode, word: input.word, final: input.final, message: input.message }),
);
const ok = computed(() => check.value.ok);
const hasFinal = computed(() => input.mode === "first" && String(input.final || "").trim() !== "");
const codeLen = computed(() => [...String(input.message || "").replace(/[^\p{L}\p{N}]/gu, "")].length);

const rtl = computed(() => /[\u0590-\u05FF]/.test(input.questions) || (!input.questions && lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);
const title = computed(() => String(input.heading || "").trim() || sheetT("gb.sheet.title"));
const book = computed(() => String(input.book || "").trim());

const frame = computed(() => sheetGeometry(input.paper));
// Many questions on small paper: the text shrinks a little, never below 8pt.
const layout = computed(() => {
  const f = frame.value;
  const rows = check.value.questions.length * (input.showBlanks ? 2.2 : 1.4) + 8;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 4;
  const fit = (f.frameH - top - f.mark - 4) / (rows * 1.6 * PT_TO_MM);
  return { top, pt: Math.max(8, Math.min(f.maxPt, fit)) };
});
const bodyStyle = computed(() => ({
  top: mm(layout.value.top),
  left: mm(frame.value.mark),
  right: mm(frame.value.mark),
  fontSize: `${layout.value.pt}pt`,
}));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h2>{{ t("gb.title") }}</h2>
        <p class="sub">{{ t("gb.intro") }}</p>
      </div>

      <div>
        <label for="gb-book">{{ t("gb.book") }}</label>
        <input id="gb-book" type="text" dir="auto" v-model="s.book" :placeholder="t('gb.bookPh')" />
      </div>

      <div class="row">
        <div>
          <label for="gb-mode">{{ t("gb.mode") }}</label>
          <select id="gb-mode" v-model="s.mode">
            <option value="first">{{ t("gb.modeFirst") }}</option>
            <option value="answers">{{ t("gb.modeAnswers") }}</option>
          </select>
        </div>
        <div>
          <label for="gb-paper">{{ t("gb.paper") }}</label>
          <select id="gb-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="gb-q">{{ t("gb.questions") }}</label>
        <textarea id="gb-q" dir="auto" rows="7" v-model="s.questions" />
        <p class="hint">{{ t("gb.questionsHint") }}</p>
      </div>

      <template v-if="s.mode === 'first'">
        <p class="spelled" v-if="check.word">{{ t("gb.spelled") }} <b dir="auto">{{ check.word }}</b></p>
        <div>
          <label for="gb-word">{{ t("gb.word") }}</label>
          <input id="gb-word" type="text" dir="auto" v-model="s.word" />
          <p class="hint">{{ t("gb.wordHint") }}</p>
        </div>
        <div>
          <label for="gb-final">{{ t("gb.final") }}</label>
          <textarea id="gb-final" dir="auto" rows="3" v-model="s.final" :placeholder="t('gb.finalPh')" />
          <p class="hint">{{ t("gb.finalHint") }}</p>
        </div>
      </template>

      <div>
        <label for="gb-code">{{ t(s.mode === "answers" ? "gb.codeAnswers" : hasFinal ? "gb.code" : "gb.codeWord") }}</label>
        <input id="gb-code" type="text" dir="auto" v-model="s.message" />
      </div>

      <div>
        <label for="gb-heading">{{ t("gb.heading") }}</label>
        <input id="gb-heading" type="text" dir="auto" v-model="s.heading" :placeholder="t('gb.sheet.title')" />
      </div>
      <div>
        <label for="gb-outro">{{ t("gb.outro") }}</label>
        <input id="gb-outro" type="text" dir="auto" v-model="s.outro" :placeholder="t('gb.outroPh')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.showBlanks" /> {{ t("gb.showBlanks") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("gb.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="reset">{{ t("common.reset") }}</button>
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("gb.summary", { n: check.questions.length }) }}</p>
        <p v-for="(p, i) in check.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("gb.tip") }}</p>
    </aside>

    <main class="pages">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="title" :label="t('gb.pagePuzzle')">
        <div class="body" :style="bodyStyle">
          <p class="lead">{{ sheetT(input.mode === "answers" ? "gb.sheet.leadAnswers" : "gb.sheet.leadFirst", { book }) }}</p>
          <ol class="qs">
            <li v-for="(q, i) in check.questions" :key="i">
              <p>
                <span v-if="q.page" class="page">{{ sheetT("gb.sheet.page", { page: q.page }) }}</span>
                {{ q.question }}
              </p>
              <p v-if="input.showBlanks" class="blanks" :class="{ first: input.mode === 'first' }">
                <span v-for="(n, w) in blanks(q.answer)" :key="w" class="word"><span v-for="k in n" :key="k" class="cell"></span></span>
              </p>
            </li>
          </ol>
          <template v-if="input.mode === 'first'">
            <p class="ask"><b>{{ sheetT("gb.sheet.word") }}</b>
              <span class="word"><span v-for="k in check.questions.length" :key="k" class="cell big"></span></span>
            </p>
            <p v-if="hasFinal" class="final">{{ input.final }}</p>
            <p v-if="hasFinal" class="ask"><b>{{ sheetT("gb.sheet.code") }}</b>
              <span class="word" dir="ltr"><span v-for="k in codeLen" :key="k" class="cell big"></span></span>
            </p>
          </template>
          <p v-else class="ask"><b>{{ sheetT(check.questions.length === 1 ? "gb.sheet.answerOne" : "gb.sheet.codeAnswers") }}</b>
            <span class="word" dir="ltr"><span v-for="k in codeLen" :key="k" class="cell big"></span></span>
          </p>
          <p v-if="input.outro" class="outro">{{ input.outro }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('gb.sheet.keyTitle')" :label="t('gb.pageKey')"
      >
        <div class="body" :style="bodyStyle">
          <ol class="qs">
            <li v-for="(q, i) in check.questions" :key="i">
              <p><span v-if="q.page" class="page">{{ sheetT("gb.sheet.page", { page: q.page }) }}</span> {{ q.question }}: <b>{{ q.answer }}</b></p>
            </li>
          </ol>
          <p v-if="input.mode === 'first'"><b>{{ sheetT("gb.sheet.keyWord") }}</b> {{ check.word }}</p>
          <p v-if="hasFinal" class="final">{{ input.final }}</p>
          <p><b>{{ sheetT("gb.sheet.keyCode") }}</b> <bdi>{{ input.message }}</bdi></p>
          <p class="small">{{ sheetT("gb.sheet.keyCheck") }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
textarea {
  font-family: inherit;
  line-height: 1.5;
}
.spelled {
  margin: 0;
  font-size: 14px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 3mm;
  font-family: "Frank Ruhl Libre", "David", serif;
}
.body p {
  margin: 0;
}
.lead {
  font-weight: 700;
}
.qs {
  margin: 0;
  padding-inline-start: 6mm;
  display: flex;
  flex-direction: column;
  gap: 2.5mm;
}
.page {
  color: #555;
  font-size: 0.85em;
}
.blanks {
  display: flex;
  flex-wrap: wrap;
  gap: 1mm 4mm;
  margin-top: 1mm !important;
}
.word {
  display: inline-flex;
  gap: 0.8mm;
  vertical-align: middle;
}
.cell {
  display: inline-block;
  width: 5mm;
  height: 6mm;
  border-bottom: 0.35mm solid #000;
}
/* The first letter of each answer is the one that counts. */
.blanks.first .word:first-child .cell:first-child {
  border: 0.45mm solid #000;
  border-radius: 1mm;
  background: #eee;
}
.cell.big {
  width: 7mm;
  height: 8mm;
  border: 0.35mm solid #000;
  border-radius: 1mm;
}
.ask {
  display: flex;
  align-items: center;
  gap: 3mm;
  flex-wrap: wrap;
}
.final {
  font-style: italic;
}
.outro {
  text-align: center;
  font-weight: 700;
}
.small {
  font-size: 0.8em;
  color: #444;
}
</style>
