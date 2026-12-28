<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import CodeSymbol from "./CodeSymbol.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { joinRows, rowBreaks } from "../../print/rows.js";
import { morseFlasher } from "../../play/morse.js";
import { countLines, DEFAULT_MESSAGE, encode, keyTable, LAYOUT, lineHeight, ROW_GAP, TAP, WORD_GAP, WRITE_H } from "./codes.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: DEFAULT_MESSAGE.he },
  en: { message: DEFAULT_MESSAGE.en },
  es: { message: DEFAULT_MESSAGE.es },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.codes.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  code: "morse",
  title: "",
  size: "medium",
  wordMarks: true,
  writeLines: true,
  showEmpty: true,
  emboss: false,
  keySheet: true,
  answerKey: true,
  paper: "A4",
  landscape: false,
}));

usePageSize(() => s.paper, () => !!s.landscape);

// The sheet's language follows the message (Spanish keeps its Ñ and, in Braille, its accents).
const enc = computed(() => encode(input.message, input.code, sheetLang(input.message, lang.value)));

// Morse: the organiser's phone flashes the message over and over (its screen,
// and its flashlight where the phone allows), for a field game's distant signal.
const flasher = morseFlasher();
onUnmounted(() => flasher.stop());
const flash = () =>
  flasher.start(
    enc.value.words.map((w) => w.map((l) => l.sym)),
    { ...tIn(lang.value, "codes.flashWords"), round: (n) => t("codes.flashRound", { n }) },
    lang.value === "he" ? "rtl" : "ltr",
  );
const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
const embossing = computed(() => input.code === "braille" && input.emboss);
const problems = computed(() => {
  const list = [];
  if (!enc.value.words.length) list.push({ level: "error", code: "codes-nothing" });
  if (enc.value.words.length && u.value < chosenU.value - 1e-6) list.push({ level: "warning", code: "codes-shrunk" });
  if (enc.value.unsupported.length) list.push({ level: "warning", code: "codes-unsupported", chars: enc.value.unsupported.join(" ") });
  return list;
});
const ok = computed(() => !problems.value.some((p) => p.level === "error"));

const rtl = computed(() => enc.value.rtl);
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(enc.value.script, key, params);
// Braille reads left to right in every language; for embossing the back is
// mirrored, so it runs right to left there.
const codeDir = computed(() => {
  if (input.code === "braille") return embossing.value ? "rtl" : "ltr";
  return sheetDir.value;
});

const SIZES = { small: 2.2, medium: 3.2, large: 4.5 };
const PAPER_SCALE = { A4: 1, A5: 0.8, A6: 0.6 };
const chosenU = computed(() => SIZES[input.size] * (PAPER_SCALE[input.paper] || 1));
const hasTitle = computed(() => !!input.title.trim() && !embossing.value);
const wordMarksOn = computed(() => input.wordMarks && !embossing.value && input.code !== "braille");
const writeOn = computed(() => input.writeLines && !embossing.value);
const messageTop = computed(() => (hasTitle.value ? titleMm.value + frame.value.mark + 4 : frame.value.mark + 4));
// The chosen size is a maximum: a long message is drawn smaller to fit the page.
const fitU = computed(() => {
  if (embossing.value || !enc.value.words.length) return chosenU.value;
  const W = frame.value.frameW - 2 * frame.value.mark - 1;
  const H = frame.value.frameH - messageTop.value - frame.value.mark - 2;
  const fits = (u) =>
    countLines(enc.value.words, input.code, W / u, { writeLines: writeOn.value, wordMark: wordMarksOn.value }) *
      lineHeight(input.code, writeOn.value) * u - ROW_GAP * u + rowBreaks(enc.value.words) * ROW_GAP * u <= H;
  if (fits(chosenU.value)) return chosenU.value;
  let lo = 0.3;
  let hi = chosenU.value;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
});
const u = computed(() => fitU.value);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const textPt = computed(() => frame.value.maxPt);
// Key: long signs (five Morse dashes, eight bits, a digit in semaphore) get three columns.
// A landscape page is wide and short: two more columns.
const keyCols = computed(() => (["morse", "binary", "semaphore"].includes(input.code) ? 3 : 4) + (input.landscape ? 2 : 0));
const KEY_WIDEST = { morse: 19, binary: 9.75, semaphore: 9, flags: 3.6, pigpen: 2.4 };
const KEY_CAP = { flags: 1.5, pigpen: 1.8, semaphore: 1.3, binary: 1.4 };
const keyU = computed(() => {
  const colW = (frame.value.frameW - 2 * frame.value.mark - (keyCols.value - 1) * 4) / keyCols.value;
  const widest = KEY_WIDEST[input.code] || 6.5;
  return Math.min(2.2 * (KEY_CAP[input.code] || 1) * (PAPER_SCALE[input.paper] || 1), (colW - 9) / widest);
});

const keyRows = computed(() => keyTable(input.code, enc.value.script));

// The key shrinks to fit its page when it's too tall (a short page: A6
// landscape). Measured once drawn, against the sheet itself, so a preview's
// scaling doesn't matter: the key's natural height is its height now over
// its zoom now.
const keyBox = ref(null);
const keyFit = ref(1);
function fitKey() {
  const box = keyBox.value;
  const sheet = box?.closest("section.sheet");
  const sheetPx = sheet?.getBoundingClientRect().height;
  if (!sheetPx) return;
  const pxPerMm = sheetPx / (frame.value.h - 0.5);
  const natural = box.getBoundingClientRect().height / pxPerMm / keyFit.value;
  const room = frame.value.frameH - (titleMm.value + frame.value.mark + 4) - frame.value.mark - 2;
  const fit = natural > room ? Math.max(0.4, Math.floor((room / natural) * 100) / 100) : 1;
  if (Math.abs(fit - keyFit.value) > 0.005) keyFit.value = fit;
}
const refit = () => nextTick(fitKey);
watch(() => [keyRows.value, keyU.value, keyCols.value, frame.value, textPt.value, input.code, input.keySheet], refit, { flush: "post" });
onMounted(() => {
  refit();
  document.fonts?.ready.then(refit);
});
const tapSquare = computed(() => TAP[enc.value.script].map((row) => [...row]));
const decoded = computed(() => joinRows(enc.value.words, (w) => w.map((l) => l.char).join("")));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("codes.title") }}</h1>
        <p class="sub">{{ t("codes.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="cd-msg">{{ t("codes.message") }}</label>
        <textarea id="cd-msg" v-model="s.message" dir="auto" class="short" />
      </div>

      <div class="row">
        <div>
          <label for="cd-code">{{ t("codes.code") }}</label>
          <select id="cd-code" v-model="s.code">
            <option value="morse">{{ t("codes.morse") }}</option>
            <option value="braille">{{ t("codes.braille") }}</option>
            <option value="tap">{{ t("codes.tap") }}</option>
            <option value="semaphore">{{ t("codes.semaphore") }}</option>
            <option value="flags">{{ t("codes.flags") }}</option>
            <option value="binary">{{ t("codes.binary") }}</option>
            <option value="pigpen">{{ t("codes.pigpen") }}</option>
          </select>
        </div>
        <div>
          <label for="cd-size">{{ t("codes.size") }}</label>
          <select id="cd-size" v-model="s.size">
            <option value="small">{{ t("codes.small") }}</option>
            <option value="medium">{{ t("codes.medium") }}</option>
            <option value="large">{{ t("codes.large") }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="cd-title">{{ t("codes.sheetTitle") }}</label>
          <input id="cd-title" type="text" dir="auto" v-model="s.title" :placeholder="t('codes.sheetTitleHint')" />
        </div>
        <div>
          <label for="cd-paper">{{ t("codes.paper") }}</label>
          <select id="cd-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">

        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label v-if="s.code !== 'braille'"><input type="checkbox" v-model="s.wordMarks" /> {{ t("codes.wordMarks") }}</label>
        <label><input type="checkbox" v-model="s.writeLines" /> {{ t("codes.writeLines") }}</label>
        <template v-if="s.code === 'braille'">
          <label><input type="checkbox" v-model="s.showEmpty" :disabled="s.emboss" /> {{ t("codes.showEmpty") }}</label>
          <label><input type="checkbox" v-model="s.emboss" /> {{ t("codes.emboss") }}</label>
        </template>
        <label><input type="checkbox" v-model="s.keySheet" /> {{ t("codes.keySheet") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("codes.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div v-if="s.code === 'morse' && ok" class="flash">
        <button class="ghost" @click="flash">{{ t("codes.flash") }}</button>
        <p>{{ t("codes.flashHint") }}</p>
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("codes.summary", { letters: decoded.replace(/\s/g, "").length, words: enc.words.length }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t(embossing ? "codes.printTipEmboss" : s.code === "tap" ? "codes.printTipTap" : s.code === "flags" ? "codes.printTipFlags" : "codes.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <!-- The coded message -->
      <PrintSheet :geo="frame" :dir="sheetDir" :title="embossing ? '' : input.title.trim()" :label="t(embossing ? 'codes.pageEmboss' : 'codes.pageMessage')">
        <div
          class="message"
          :dir="codeDir"
          :style="{
            top: mm(messageTop),
            left: mm(frame.mark), right: mm(frame.mark),
            columnGap: mm(embossing ? 8.7 : u * WORD_GAP), rowGap: mm(embossing ? 3.8 : u * ROW_GAP),
          }"
        >
          <template v-for="(word, w) in enc.words" :key="w">
            <!-- An Enter in the message: a new row, with a little more space -->
            <span v-if="word.br" class="row-break" />
            <div class="word" :style="{ gap: mm(embossing ? 6.2 - 2.5 - 1.2 : u * LAYOUT[input.code].letterGap) }">
              <div v-for="(l, i) in word" :key="i" class="letter">
                <div class="sym" :style="{ height: mm(embossing ? 6.2 : u * LAYOUT[input.code].symH) }">
                  <CodeSymbol :code="input.code" :sym="l.sym" :u="u" :show-empty="input.showEmpty" :emboss="embossing" :rtl="rtl" />
                </div>
                <div v-if="writeOn" class="write" :style="{ height: mm(u * WRITE_H), minWidth: mm(u * WRITE_H) }" />
              </div>
              <!-- Word mark: kept with its word, so it never starts a line -->
              <span v-if="wordMarksOn && w < enc.words.length - 1 && !enc.words[w + 1].br" class="word-mark" :style="{ fontSize: mm(u * 2.4), height: mm(u * LAYOUT[input.code].symH) }">/</span>
            </div>
          </template>
        </div>
      </PrintSheet>

      <!-- The key -->
      <PrintSheet
        v-if="input.keySheet"
        :geo="frame" :dir="sheetDir" :title="sheetT('codes.sheet.keyTitle.' + input.code)" :label="t('codes.pageKey')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <div ref="keyBox" class="key-fit" :style="{ zoom: keyFit }">
          <table v-if="input.code === 'tap'" class="tap-square" :style="{ fontSize: `${textPt * 1.6}pt` }">
            <tr>
              <th></th>
              <th v-for="c in 5" :key="c">{{ c }}</th>
            </tr>
            <tr v-for="(row, r) in tapSquare" :key="r">
              <th>{{ r + 1 }}</th>
              <td v-for="c in 5" :key="c">{{ row[c - 1] || "" }}</td>
            </tr>
          </table>
          <p v-if="input.code === 'tap'" class="key-note">{{ sheetT("codes.sheet.tapHow." + enc.script) }}</p>
          <div v-else class="key-grid" :dir="sheetDir" :style="{ gridTemplateColumns: `repeat(${keyCols}, 1fr)` }">
            <div v-for="row in keyRows" :key="row.char" class="key-item">
              <strong>{{ row.char }}</strong>
              <CodeSymbol :code="input.code" :sym="row.sym" :u="keyU" :rtl="rtl" />
            </div>
          </div>
          <p v-if="input.code === 'braille'" class="key-note">{{ sheetT("codes.sheet.brailleHow") }}</p>
          <p v-if="input.code === 'semaphore'" class="key-note">{{ sheetT("codes.sheet.semaphoreHow") }}</p>
          <p v-if="input.code === 'binary'" class="key-note">{{ sheetT("codes.sheet.binaryHow." + enc.script) }}</p>
          <p v-if="enc.script === 'he' && ['semaphore', 'flags', 'pigpen'].includes(input.code)" class="key-note">{{ sheetT("codes.sheet.hebrewOrder") }}</p>
          <p v-if="enc.script === 'es' && !['braille', 'tap'].includes(input.code)" class="key-note">{{ sheetT(input.code === "morse" ? "codes.sheet.spanishAccents" : "codes.sheet.spanishN") }}</p>
          </div>
        </div>
      </PrintSheet>

      <!-- Answer key -->
      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('codes.sheet.answerTitle')" :label="t('codes.pageAnswer')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="rows"><strong>{{ sheetT("codes.sheet.message") }}</strong> {{ input.message.trim() }}</p>
          <p class="rows"><strong>{{ sheetT("codes.sheet.decoded") }}</strong> {{ decoded }}</p>
          <p v-if="enc.unsupported.length">{{ sheetT("codes.sheet.left", { chars: enc.unsupported.join(" ") }) }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.flash {
  margin: 12px 0;
}
.flash p {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
}
.message,
.key {
  position: absolute;
}
.message {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
}
.row-break {
  flex-basis: 100%;
  height: 0;
}
.rows {
  white-space: pre-line;
}
.word {
  display: flex;
  flex-wrap: wrap; /* a long word in Morse can be wider than the page */
  row-gap: inherit;
}
.letter {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.sym {
  display: flex;
  align-items: center;
}
.write {
  align-self: stretch;
  border-bottom: var(--write-line, 0.3pt solid #888);
}
.word-mark {
  display: flex;
  align-items: center;
  line-height: 1;
  color: #555;
  font-family: "Heebo", Arial, sans-serif;
}
.key,
.key-fit {
  display: flex;
  flex-direction: column;
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.key p {
  margin: 0;
}
.key-grid {
  display: grid;
  gap: 3mm 4mm;
}
.key-item {
  display: flex;
  align-items: center;
  gap: 3mm;
}
.key-item strong {
  min-width: 1.2em;
  font-size: 1.3em;
}
.key-note {
  color: #333;
}
.tap-square {
  border-collapse: collapse;
  align-self: center;
}
.tap-square th,
.tap-square td {
  width: 1.6em;
  height: 1.6em;
  text-align: center;
}
.tap-square td {
  border: 0.5pt solid #000;
  font-weight: 700;
}
.tap-square th {
  color: #555;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 0.7em;
}
</style>
