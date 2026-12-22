<script setup>
import { computed, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { useFillCard } from "../../print/fillCard.js";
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

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.guidebook.v1", () => ({
  ...DEFAULTS[lang.value],
  heading: "",
  mode: "first", // first: first letters spell a word | answers: the answers are the code
  outro: "",
  showBlanks: true,
  answerKey: true,
  phone: false,
  paper: "A5",
  landscape: true,
}));
usePageSize(() => s.paper, () => !!s.landscape);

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

const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
// The body fills the card down to the bottom marks; its text grows to fill
// it, or shrinks when there are many questions.
const bodyStyle = computed(() => ({
  top: mm(frame.value.titlePt * PT_TO_MM * 1.9 + frame.value.mark + 4),
  bottom: mm(frame.value.mark + 1),
  left: mm(frame.value.mark),
  right: mm(frame.value.mark),
}));
const root = ref(null);
useFillCard(
  root,
  () => ({ min: 6.5, max: frame.value.maxPt * 1.7 }),
  () => [input, frame.value],
);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool" ref="root">
    <aside class="panel">
      <div>
        <h1>{{ t("gb.title") }}</h1>
        <p class="sub">{{ t("gb.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="gb-book">{{ t("gb.book") }}</label>
        <input id="gb-book" type="text" dir="auto" v-model="s.book" :placeholder="t('gb.bookPh')" />
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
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
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("gb.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("gb.summary", { n: check.questions.length }) }}</p>
        <p v-for="(p, i) in check.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("gb.tip") }}</p>
    </aside>

    <main class="pages">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="title" :label="t('gb.pagePuzzle')">
        <div class="body fit" :style="bodyStyle">
          <p class="lead">{{ sheetT(input.mode === "answers" ? "gb.sheet.leadAnswers" : "gb.sheet.leadFirst", { book }) }}</p>
          <ol class="qs">
            <li v-for="(q, i) in check.questions" :key="i">
              <p>
                <span class="n">{{ i + 1 }}.</span>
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
        <div class="body fit" data-fit-group="key" :data-fit-max="frame.maxPt * 1.15" :style="bodyStyle">
          <ol class="qs">
            <li v-for="(q, i) in check.questions" :key="i">
              <p><span class="n">{{ i + 1 }}.</span> <span v-if="q.page" class="page">{{ sheetT("gb.sheet.page", { page: q.page }) }}</span> {{ q.question }}: <b>{{ q.answer }}</b></p>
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
  justify-content: center;
  overflow: hidden;
  gap: 0.55em;
  font-family: var(--card-font);
  color: var(--card-ink);
}
.body p {
  margin: 0;
}
.lead {
  font-weight: 700;
  color: var(--card-accent);
}
/* The questions in a tinted panel, as on the Timna prologue card. */
.qs {
  margin: 0;
  padding: 0.55em 0.8em;
  background: var(--card-panel);
  border: 0.3mm solid var(--card-panel-rule);
  border-radius: 0.6em;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.45em;
}
/* The blanks sit at the end of the question's line, or wrap below it. */
.qs li {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.15em 1em;
}
.qs li > p:first-child {
  flex: 1 1 auto;
}
.qs li > .blanks {
  margin-inline-start: auto;
}
.n {
  font-weight: 800;
  color: var(--card-accent);
  margin-inline-end: 0.25em;
}
.page {
  color: #6b574c;
  font-size: 0.85em;
}
.blanks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2em 0.9em;
}
.word {
  display: inline-flex;
  gap: 0.15em;
  vertical-align: middle;
}
.cell {
  display: inline-block;
  width: 1.05em;
  height: 1.3em;
  border-bottom: 0.35mm solid var(--card-ink);
}
/* The first letter of each answer is the one that counts. */
.blanks.first .word:first-child .cell:first-child {
  border: 0.45mm solid var(--card-slot-rule);
  border-radius: 0.2em;
  background: var(--card-tint);
}
.cell.big {
  width: 1.45em;
  height: 1.65em;
  background: var(--card-slot-bg);
  border: 0.45mm solid var(--card-slot-rule);
  border-radius: 0.2em;
}
.ask {
  display: flex;
  align-items: center;
  gap: 0.6em;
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
