<script setup>
import { computed, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { bookPages, layoutText, planBookCipher, tokenize } from "./book.js";
import BookPagesInput from "./BookPagesInput.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { bookDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.book.v1", () => bookDefaults(lang.value));

usePageSize(() => s.paper);

// Lines are broken here, with the printed font's real widths, so that line
// and word numbers on the clue sheet match the printed page exactly.
const FONT = '"Heebo"';
const fontsReady = ref(false);
document.fonts.load(`400 20px ${FONT}`, "אבג abc 123").then(() => (fontsReady.value = true));
const ctx = document.createElement("canvas").getContext("2d");
const measureAt100 = (text) => {
  ctx.font = `400 100px ${FONT}, Arial, sans-serif`;
  return ctx.measureText(text).width / 100; // in font sizes
};

const frame = computed(() => sheetGeometry(input.paper));
const rtl = computed(() => /[\u0590-\u05FF]/.test(input.text));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The sheets speak the text's language (Hebrew, Spanish or English).
const textLang = computed(() => (rtl.value ? "he" : sheetLang(input.text, lang.value === "es" ? "es" : "en") === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(textLang.value, key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);

const DEFAULT_PT = { A4: 12, A5: 10.5, A6: 9 };
const fontMm = computed(() => (parseFloat(input.fontPt) || DEFAULT_PT[input.paper] || 11) * PT_TO_MM);
const LINE_H = 1.6; // in font sizes
const GUTTER = 8; // mm, for line or paragraph numbers
const numbered = computed(() => input.refBy === "paragraph" || input.lineNumbers !== "none");
const textBox = computed(() => {
  const f = frame.value;
  const head = input.bookTitle.trim() ? fontMm.value * 2.6 : 0;
  const top = f.mark + 2 + head;
  const bottom = f.mark + fontMm.value * 2.4; // room for the page number
  const width = f.frameW - 2 * f.mark - (numbered.value ? GUTTER : 0);
  const lines = Math.max(3, Math.floor((f.frameH - top - bottom) / (fontMm.value * LINE_H)));
  return { top, width, lines };
});

// print: the tool prints the text; book: the user's real book, page by page.
const isBook = computed(() => input.source === "book");
const refBy = computed(() => (isBook.value ? "line" : input.refBy));
const paragraphs = computed(() => tokenize(input.text));
const printedPages = computed(() => {
  fontsReady.value; // measure again once the font has loaded
  const F = fontMm.value;
  return layoutText(paragraphs.value, {
    measure: (w) => measureAt100(w) * F,
    space: measureAt100(" ") * F,
    lineWidth: textBox.value.width * 0.98,
    linesPerPage: textBox.value.lines,
  });
});
const bookEntries = computed(() => input.bookEntries.filter((e) => e.text.trim()));
const pages = computed(() => (isBook.value ? bookPages(bookEntries.value) : printedPages.value));
const plan = computed(() =>
  planBookCipher({
    pages: pages.value,
    message: input.message,
    unit: input.unit,
    refBy: refBy.value,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    pageNumbers: isBook.value ? bookEntries.value.map((e, i) => parseInt(e.number, 10) || i + 1) : null,
  }),
);
const problems = computed(() => {
  const list = [...plan.value.problems];
  if (isBook.value) {
    if (!bookEntries.value.length) list.unshift({ level: "error", code: "book-no-pages" });
    else if (bookEntries.value.some((e) => !parseInt(e.number, 10))) list.push({ level: "warning", code: "book-page-numbers" });
  } else if (!paragraphs.value.length) list.unshift({ level: "error", code: "book-no-text" });
  return list;
});
const ok = computed(() => !problems.value.some((p) => p.level === "error"));

// What each number in a clue means, for the clue sheet's legend.
const legendKey = computed(() => {
  const parts = refBy.value === "paragraph" ? ["paragraph", "word"] : plan.value.onePage ? ["line", "word"] : ["page", "line", "word"];
  if (input.unit === "letters") parts.push("letter");
  return parts;
});
const showLineNo = (i, line) => {
  if (input.refBy === "paragraph") return line.first ? line.paragraph : "";
  if (input.lineNumbers === "all") return i + 1;
  if (input.lineNumbers === "five") return (i + 1) % 5 === 0 || i === 0 ? i + 1 : "";
  return "";
};

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("book.title") }}</h1>
        <p class="sub">{{ t("book.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="bk-source">{{ t("book.source") }}</label>
        <select id="bk-source" v-model="s.source">
          <option value="print">{{ t("book.sourcePrint") }}</option>
          <option value="book">{{ t("book.sourceBook") }}</option>
        </select>
      </div>

      <div v-if="s.source === 'print'">
        <label for="bk-text">{{ t("book.text") }}</label>
        <textarea id="bk-text" v-model="s.text" dir="auto" />
        <p class="hint">{{ t("book.textHint") }}</p>
      </div>
      <div v-else>
        <label>{{ t("book.bookPages") }}</label>
        <p class="hint first">{{ t("book.bookPagesHint") }}</p>
        <BookPagesInput v-model="s.bookEntries" />
      </div>

      <div>
        <label for="bk-msg">{{ t("book.message") }}</label>
        <input id="bk-msg" type="text" dir="auto" v-model="s.message" />
      </div>

      <div class="row">
        <div>
          <label for="bk-unit">{{ t("book.unit") }}</label>
          <select id="bk-unit" v-model="s.unit">
            <option value="words">{{ t("book.unitWords") }}</option>
            <option value="first">{{ t("book.unitFirst") }}</option>
            <option value="letters">{{ t("book.unitLetters") }}</option>
          </select>
        </div>
        <div v-if="s.source === 'print'">
          <label for="bk-ref">{{ t("book.refBy") }}</label>
          <select id="bk-ref" v-model="s.refBy">
            <option value="line">{{ t("book.refLine") }}</option>
            <option value="paragraph">{{ t("book.refParagraph") }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row" v-if="s.source === 'print'">
        <div v-if="s.refBy === 'line'">
          <label for="bk-nums">{{ t("book.lineNumbers") }}</label>
          <select id="bk-nums" v-model="s.lineNumbers">
            <option value="five">{{ t("book.numbersFive") }}</option>
            <option value="all">{{ t("book.numbersAll") }}</option>
            <option value="none">{{ t("book.numbersNone") }}</option>
          </select>
        </div>
        <div>
          <label for="bk-paper">{{ t("book.paper") }}</label>
          <select id="bk-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="bk-title">{{ t(s.source === "book" ? "book.bookName" : "book.bookTitle") }}</label>
          <input id="bk-title" type="text" dir="auto" v-model="s.bookTitle" :placeholder="t('book.bookTitleHint')" />
        </div>
        <div v-if="s.source === 'book'">
          <label for="bk-paper2">{{ t("book.paper") }}</label>
          <select id="bk-paper2" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div v-else>
          <label for="bk-font">{{ t("book.font") }}</label>
          <input id="bk-font" type="number" min="6" max="24" step="0.5" :placeholder="String(DEFAULT_PT[s.paper])" v-model="s.fontPt" />
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.writeLines" /> {{ t("book.writeLines") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("book.answerKey") }}</label>
        <PhoneOption :settings="s" :note="!isBook && refBy === 'line' ? t('book.phoneLines') : ''" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">
          {{ t(isBook ? "book.summaryBook" : "book.summary", { pages: pages.length, clues: plan.clues.flat().length }) }}
        </p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t(isBook ? "book.printTipBook" : "book.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <!-- The text, page by page -->
      <PrintSheet
        v-for="(page, pg) in isBook ? [] : pages"
        :key="pg"
        :geo="frame" :dir="sheetDir" :label="t('book.pageText', { n: pg + 1 })"
      >
        <div v-if="input.bookTitle.trim()" class="running-head" :style="{ top: mm(frame.mark + 1), left: mm(frame.mark), right: mm(frame.mark), fontSize: mm(fontMm * 0.85) }">
          {{ input.bookTitle.trim() }}
        </div>
        <div class="text" :style="{ top: mm(textBox.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: mm(fontMm), lineHeight: mm(fontMm * LINE_H) }">
          <div v-for="(line, i) in page" :key="i" class="line">
            <span v-if="numbered" class="num" :style="{ width: mm(GUTTER) }">{{ showLineNo(i, line) }}</span>
            <span class="words">{{ line.words.map((w) => w.text).join(" ") }}</span>
          </div>
        </div>
        <div class="folio" :style="{ bottom: mm(frame.mark), fontSize: mm(fontMm * 0.85) }">{{ pg + 1 }}</div>
      </PrintSheet>

      <!-- The clues -->
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('book.sheet.cluesTitle')" :label="t('book.pageClues')">
        <div class="clues-wrap" :style="{ top: mm(titleMm + frame.mark + 3), left: mm(frame.mark), right: mm(frame.mark) }">
          <p v-if="isBook && input.bookTitle.trim()" class="legend">{{ sheetT("book.sheet.fromBook", { name: input.bookTitle.trim() }) }}</p>
          <p class="legend">{{ legendKey.map((k) => sheetT("book.sheet.part." + k)).join(" – ") }}</p>
          <div class="clues">
            <template v-for="(word, w) in plan.clues" :key="w">
              <div class="word">
                <div v-for="(c, i) in word" :key="i" class="clue">
                  <strong dir="ltr">{{ c.ref.join("-") }}</strong>
                  <span v-if="input.writeLines" class="write" :class="{ wide: input.unit === 'words' }" />
                </div>
              </div>
              <span v-if="w < plan.clues.length - 1" class="sep">/</span>
            </template>
          </div>
        </div>
      </PrintSheet>

      <!-- Answer key -->
      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('book.sheet.keyTitle')" :label="t('book.pageKey')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 3), left: mm(frame.mark), right: mm(frame.mark) }">
          <p><strong>{{ sheetT("book.sheet.message") }}</strong> {{ input.message.trim() }}</p>
          <table>
            <tr v-for="(c, i) in plan.clues.flat()" :key="i">
              <td dir="ltr">{{ c.ref.join("-") }}</td>
              <td>{{ c.answer }}</td>
              <td v-if="input.unit !== 'words'"><strong>{{ c.letter }}</strong></td>
            </tr>
          </table>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
.hint.first {
  margin: 0 0 8px;
}
.text,
.running-head,
.folio,
.clues-wrap,
.key {
  position: absolute;
}
.text,
.running-head,
.folio {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 400;
}
.line {
  display: flex;
  white-space: nowrap;
}
.num {
  flex: none;
  color: #666;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 0.6em;
  text-align: center;
}
.running-head {
  text-align: center;
  font-style: italic;
  color: #444;
}
.folio {
  left: 0;
  right: 0;
  text-align: center;
  color: #444;
}
.clues-wrap,
.key {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 11pt;
}
.legend {
  margin: 0 0 4mm;
  color: #444;
}
.clues {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6mm 4mm;
}
.word {
  display: flex;
  flex-wrap: wrap;
  gap: 4mm;
}
.clue {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5mm;
  min-width: 12mm;
}
.write {
  align-self: stretch;
  height: 6mm;
  border-bottom: var(--write-line, 0.4pt solid #888);
}
.write.wide {
  min-width: 22mm;
}
.sep {
  color: #666;
}
.key {
  font-family: "Heebo", Arial, sans-serif;
}
.key table {
  border-collapse: collapse;
  margin-top: 3mm;
}
.key td {
  padding: 0.8mm 3mm;
  border-bottom: 0.3pt solid #ccc;
}
</style>
