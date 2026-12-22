<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import PhoneOption from "../../components/PhoneOption.vue";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { fitMessage } from "../../print/fitText.js";
import { ARROWS, EMOJI, moveCard, planCards } from "./riddlecards.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: [
    { text: "איפה שפעם זרמו מים, פנו אל השמש העולה.", answer: "ערוץ הנחל היבש, ומשם מזרחה", icon: "e" },
    { text: "ספרו עשרים צעדים עד העץ היחיד שנותן צל.", answer: "עץ השיטה", icon: "🌳" },
    { text: "חפשו את הסלע שנראה כמו גמל יושב, והציצו מתחת לדבשת.", answer: "סלע הגמל", icon: "🐪" },
    { text: "בצהריים לכו לאן שהצל שלכם מצביע.", answer: "צפונה (בצהריים הצל מצביע צפונה)", icon: "n" },
    { text: "איפה שהאבנים נערמות לגל, הסתובבו כך שהרוח תנשוב בגב.", answer: "גל האבנים (רוג'ום)", icon: "🪨" },
    { text: "בסוף השביל, איפה שהאדמה נסדקת, מחכה התיבה.", answer: "התיבה, בבקעה הסדוקה", icon: "🏺" },
  ],
  en: [
    { text: "Where water once ran, turn to the rising sun.", answer: "The dry stream bed, then east", icon: "e" },
    { text: "Count twenty steps to the only tree that gives shade.", answer: "The acacia tree", icon: "🌳" },
    { text: "Find the rock that looks like a sitting camel, and look under its hump.", answer: "Camel Rock", icon: "🐪" },
    { text: "At noon, walk where your shadow points.", answer: "North (at noon shadows point north)", icon: "n" },
    { text: "Where the stones are piled high, turn so the wind is at your back.", answer: "The stone cairn", icon: "🪨" },
    { text: "At the trail's end, where the earth is cracked, the box is waiting.", answer: "The box, in the cracked mudflat", icon: "🏺" },
  ],
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.riddle-cards.v1", () => ({
  cards: DEFAULTS[lang.value].map((c) => ({ ...c })),
  title: "",
  border: "double",
  numbers: true,
  icons: true,
  landscape: true,
  answerKey: true,
  phone: false,
}));

// Cards are A6; when printing, the app gathers four of them on each A4 page.
usePageSize(() => "A6", () => s.landscape);

function addCard() {
  s.cards = [...s.cards, { text: "", answer: "", icon: "" }];
}
function removeCard(i) {
  s.cards = s.cards.filter((_, k) => k !== i);
}
function move(i, dir) {
  s.cards = moveCard(s.cards, i, dir);
}

const plan = computed(() => planCards(JSON.parse(JSON.stringify(input.cards || []))));
const problems = computed(() => plan.value.problems);
const ok = computed(() => !problems.value.some((p) => p.level === "error"));

const frame = computed(() => sheetGeometry("A6", input.landscape));
const keyFrame = computed(() => sheetGeometry("A4"));
const allText = computed(() => plan.value.cards.map((c) => c.text).join(" ") + input.title);
const rtl = computed(() => (allText.value.trim() ? /[\u0590-\u05FF]/.test(allText.value) : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);

// Each card: a band at the top for the number and the icon, the riddle as
// large as fits in the rest.
const layout = computed(() => {
  const f = frame.value;
  const pad = f.mark + 4; // inside the border, which runs inside the corner marks
  const head = input.icons || input.numbers || input.title.trim() ? Math.min(20, f.frameH * 0.24) : 0;
  return {
    pad,
    head,
    icon: head * 0.85,
    textW: f.frameW - 2 * pad,
    textH: f.frameH - 2 * pad - head - 2,
  };
});
const CHAR_W = 0.56;
const LINE_H = 1.32;
const MAX_SIZE = 30 * PT_TO_MM;
function wrap(text, cols) {
  const lines = [];
  for (const w of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && [...last].length + 1 + [...w].length <= cols) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines;
}
const fitted = computed(() =>
  plan.value.cards.map((c) => {
    const fit = fitMessage(c.text, layout.value.textW, layout.value.textH, { charW: CHAR_W, lineH: LINE_H });
    if (fit.size <= MAX_SIZE) return fit;
    // Not too big for short riddles: at the largest size, wrap only as needed.
    return { lines: wrap(c.text, Math.floor(layout.value.textW / (MAX_SIZE * CHAR_W))), size: MAX_SIZE };
  }),
);

const keyTitleMm = computed(() => keyFrame.value.titlePt * PT_TO_MM * 1.9);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("rc.title") }}</h1>
        <p class="sub">{{ t("rc.intro") }}</p>
      </div>

      <div class="cards">
        <div v-for="(c, i) in s.cards" :key="i" class="card-row">
          <div class="card-head">
            <strong>{{ i + 1 }}</strong>
            <select v-model="c.icon" :aria-label="t('rc.icon')" :title="t('rc.icon')">
              <option value="">{{ t("rc.iconNone") }}</option>
              <optgroup :label="t('rc.arrows')">
                <option v-for="(_, a) in ARROWS" :key="a" :value="a">{{ t("rc.arrow." + a) }}</option>
              </optgroup>
              <optgroup :label="t('rc.emoji')">
                <option v-for="e in EMOJI" :key="e" :value="e">{{ e }}</option>
              </optgroup>
            </select>
            <span class="spacer" />
            <button class="icon-btn" @click="move(i, -1)" :disabled="i === 0" :title="t('rc.up')">↑</button>
            <button class="icon-btn" @click="move(i, 1)" :disabled="i === s.cards.length - 1" :title="t('rc.down')">↓</button>
            <button class="icon-btn" @click="removeCard(i)" :title="t('rc.remove')">✕</button>
          </div>
          <textarea v-model="c.text" dir="auto" rows="2" class="riddle" :placeholder="t('rc.riddle')" />
          <input v-model="c.answer" type="text" dir="auto" :placeholder="t('rc.answer')" />
        </div>
        <button @click="addCard">+ {{ t("rc.add") }}</button>
      </div>

      <div class="row">
        <div>
          <label for="rc-title">{{ t("rc.cardTitle") }}</label>
          <input id="rc-title" type="text" dir="auto" v-model="s.title" :placeholder="t('rc.optional')" />
        </div>
        <div>
          <label for="rc-border">{{ t("rc.border") }}</label>
          <select id="rc-border" v-model="s.border">
            <option value="none">{{ t("rc.borderNone") }}</option>
            <option value="simple">{{ t("rc.borderSimple") }}</option>
            <option value="double">{{ t("rc.borderDouble") }}</option>
            <option value="dashed">{{ t("rc.borderDashed") }}</option>
            <option value="ornate">{{ t("rc.borderOrnate") }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.numbers" /> {{ t("rc.numbers") }}</label>
        <label><input type="checkbox" v-model="s.icons" /> {{ t("rc.icons") }}</label>
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("rc.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("rc.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("rc.summary", { n: plan.cards.length, pages: Math.ceil(plan.cards.length / 4) }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("rc.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="(c, i) in plan.cards" :key="i"
        :geo="frame" :dir="sheetDir" :label="t('rc.pageCard', { label: c.label })"
      >
        <div :class="['card', `border-${input.border}`]" :style="{ inset: mm(frame.mark) }">
          <template v-if="input.border === 'ornate'">
            <span v-for="corner in ['tl', 'tr', 'bl', 'br']" :key="corner" :class="['orn', corner]">✦</span>
          </template>
        </div>
        <div class="head" :style="{ top: mm(layout.pad), left: mm(layout.pad), right: mm(layout.pad), height: mm(layout.head) }">
          <span v-if="input.numbers" class="num" dir="ltr">{{ c.n }}<small>/{{ c.total }}</small></span>
          <span v-if="input.title.trim()" class="card-title">{{ input.title.trim() }}</span>
          <span v-if="input.icons && c.icon" class="icon" :style="{ width: mm(layout.icon), height: mm(layout.icon) }">
            <svg v-if="c.icon.kind === 'arrow'" viewBox="-10 -10 20 20" :width="mm(layout.icon)" :height="mm(layout.icon)" style="direction: ltr">
              <circle r="9.3" class="arrow-ring" />
              <path :transform="`rotate(${c.icon.angle})`" d="M0,-7 L5,-1 L1.8,-1 L1.8,6.5 L-1.8,6.5 L-1.8,-1 L-5,-1 Z" class="arrow" />
            </svg>
            <span v-else class="emoji" :style="{ fontSize: mm(layout.icon * 0.78) }">{{ c.icon.char }}</span>
          </span>
        </div>
        <div
          class="riddle-text"
          :style="{
            top: mm(layout.pad + layout.head + 2), left: mm(layout.pad), right: mm(layout.pad), height: mm(layout.textH),
            fontSize: mm(fitted[i].size), lineHeight: LINE_H,
          }"
        >
          <div v-for="(line, k) in fitted[i].lines" :key="k">{{ line }}</div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="keyFrame" :dir="sheetDir" :title="sheetT('rc.sheet.keyTitle')" :label="t('rc.pageKey')"
      >
        <table class="key" :style="{ top: mm(keyTitleMm + keyFrame.mark + 3), left: mm(keyFrame.mark), right: mm(keyFrame.mark) }">
          <thead>
            <tr>
              <th>#</th>
              <th></th>
              <th>{{ sheetT("rc.sheet.riddle") }}</th>
              <th>{{ sheetT("rc.sheet.answer") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in plan.cards" :key="c.n">
              <td class="n" dir="ltr">{{ c.label }}</td>
              <td class="ic">
                <svg v-if="c.icon?.kind === 'arrow'" viewBox="-10 -10 20 20" width="6mm" height="6mm" style="direction: ltr">
                  <path :transform="`rotate(${c.icon.angle})`" d="M0,-7 L5,-1 L1.8,-1 L1.8,6.5 L-1.8,6.5 L-1.8,-1 L-5,-1 Z" class="arrow" />
                </svg>
                <span v-else-if="c.icon">{{ c.icon.char }}</span>
              </td>
              <td>{{ c.text }}</td>
              <td class="ans">{{ c.answer || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.card-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.4);
}
.card-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.card-head select {
  width: auto;
  min-width: 0;
  flex: 0 1 150px;
}
.card-head .spacer {
  flex: 1;
}
.icon-btn {
  padding: 2px 7px;
  min-width: 0;
  line-height: 1.2;
}
.panel textarea.riddle {
  min-height: 48px;
}
.card,
.head,
.riddle-text,
.key {
  position: absolute;
}
.card {
  border-radius: 2mm;
}
.border-simple {
  border: 0.5mm solid #222;
}
.border-double {
  border: 1.4mm double #222;
}
.border-dashed {
  border: 0.5mm dashed #222;
}
.border-ornate {
  border: 0.4mm solid #222;
  outline: 0.25mm solid #222;
  outline-offset: -2mm;
}
.orn {
  position: absolute;
  font-size: 4mm;
  line-height: 1;
  color: #222;
  background: #fff;
  font-family: "DejaVu Sans", Arial, sans-serif;
}
/* On the corners of the inner line, clear of the registration marks */
.orn.tl { top: 0; left: 0; }
.orn.tr { top: 0; right: 0; }
.orn.bl { bottom: 0; left: 0; }
.orn.br { bottom: 0; right: 0; }
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3mm;
}
.num {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: bold;
  font-size: 7mm;
  line-height: 1;
}
.num small {
  font-size: 0.6em;
  color: #555;
}
.card-title {
  flex: 1;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 5mm;
}
.icon {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-inline-start: auto;
}
.emoji {
  line-height: 1;
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
}
.arrow-ring {
  fill: none;
  stroke: #222;
  stroke-width: 0.8;
}
.arrow {
  fill: #222;
}
.riddle-text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  white-space: nowrap;
}
.key {
  border-collapse: collapse;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 11pt;
}
.key th,
.key td {
  border-bottom: 0.3mm solid #bbb;
  padding: 2mm 1.5mm;
  text-align: start;
  vertical-align: middle;
}
.key th {
  border-bottom: 0.5mm solid #222;
}
.key .n {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: bold;
  white-space: nowrap;
}
.key .ic {
  width: 8mm;
  text-align: center;
  font-size: 14pt;
}
.key .ans {
  font-weight: 700;
  width: 35%;
}
</style>
