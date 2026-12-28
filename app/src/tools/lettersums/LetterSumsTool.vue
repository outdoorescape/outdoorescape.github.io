<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { LEVELS, planLetterSums } from "./lettersums.js";
import { letterSumsDefaults } from "./defaults.js";
import { alphabetOf } from "../../alphabets.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const MAX_CODE = 6;

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.letter-sums.v1", () => letterSumsDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() =>
  planLetterSums({ code: input.code, level: input.level, alphabet: alphabetOf(lang.value), seed: Math.max(1, parseInt(input.seed, 10) || 1) }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));

const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const titleTop = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const top = input.title.trim() ? titleTop : f.mark + 3;
  const w = f.frameW - 2 * f.mark;
  const cols = (plan.value.rows[2] ? [...plan.value.rows[2]].length : 4) + 1;
  // A square for every letter, as big as fits (and no bigger than 18 mm).
  const cell = Math.max(8, Math.min(18, w / (cols + 1), (f.frameH - top - 70) / 4.5));
  return { top, textPt: f.maxPt, cell, cols };
});

// The sum's rows right-aligned in squares, with + before the second.
const grid = computed(() => {
  const [a, b, c] = plan.value.rows.map((w) => [...w]);
  const n = layout.value.cols;
  const pad = (letters, sign = "") => [sign, ...Array(n - 1 - letters.length).fill(""), ...letters];
  return a ? [pad(a), pad(b, "+"), pad(c)] : [];
});

const digitOf = computed(() => {
  const m = new Map();
  plan.value.rows.forEach((w, i) => [...w].forEach((l, j) => m.set(l, String(plan.value.numbers[i])[j])));
  return m;
});
const lettersSorted = computed(() => [...digitOf.value.entries()].sort((p, q) => p[1] - q[1]));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("ls.title") }}</h1>
        <p class="sub">{{ t("ls.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="ls-code">{{ t("ls.code") }}</label>
        <input id="ls-code" type="text" dir="ltr" inputmode="numeric" v-model="s.code" />
        <p class="hint">{{ t("ls.codeHint", { max: MAX_CODE }) }}</p>
      </div>

      <div>
        <label for="ls-level">{{ t("ls.level") }}</label>
        <select id="ls-level" v-model="s.level">
          <option v-for="(_, l) in LEVELS" :key="l" :value="l">{{ t(`ls.level.${l}`) }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ls-title">{{ t("ls.sheetTitle") }}</label>
          <input id="ls-title" type="text" dir="auto" v-model="s.title" :placeholder="t('ls.sheetTitleHint')" />
        </div>
        <div>
          <label for="ls-paper">{{ t("ls.paper") }}</label>
          <select id="ls-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ls.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("ls.summary", { n: plan.given.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("ls.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('ls.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="ask">{{ t("ls.sheet.ask") }}</p>
          <!-- Sums are written right-aligned, the same in every language. -->
          <div class="sum" dir="ltr" :style="{ fontSize: mm(layout.cell * 0.62) }">
            <div v-for="(row, i) in grid" :key="i" class="sum-row" :class="{ total: i === 2 }">
              <span v-for="(ch, j) in row" :key="j" class="cell" :class="{ letter: j > 0 && ch }" :style="{ width: mm(layout.cell), height: mm(layout.cell) }">{{ ch }}</span>
            </div>
          </div>
          <div v-if="plan.given.length" class="given">
            <b>{{ t("ls.sheet.given") }}</b>
            <span v-for="g in plan.given" :key="g.letter" dir="ltr" class="clue">{{ g.letter }} = {{ g.digit }}</span>
          </div>
          <div class="code">
            <b>{{ t("ls.sheet.code") }}</b>
            <div class="code-row" dir="ltr">
              <span v-for="(l, i) in plan.codeWord" :key="i" class="slot">
                <span class="code-letter" :style="{ fontSize: mm(layout.cell * 0.55) }">{{ l }}</span>
                <span class="box" :style="{ width: mm(layout.cell), height: mm(layout.cell) }" />
              </span>
            </div>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('ls.sheet.keyTitle')" :label="t('ls.pageKey')">
        <div class="body" :style="{ top: mm(frame.titlePt * PT_TO_MM * 1.9 + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="key-code"><b>{{ t("ls.sheet.code") }}</b> <span dir="ltr">{{ plan.codeWord.map((l) => digitOf.get(l)).join("") }}</span></p>
          <p dir="ltr" class="key-sum">{{ plan.numbers[0] }} + {{ plan.numbers[1] }} = {{ plan.numbers[2] }}</p>
          <p><b>{{ t("ls.sheet.keyLetters") }}</b></p>
          <div class="key-letters" dir="ltr">
            <span v-for="[l, d] in lettersSorted" :key="l">{{ l }} = {{ d }}</span>
          </div>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.ask {
  text-align: center;
  color: #333;
}
.sum {
  display: flex;
  flex-direction: column;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
}
.sum-row {
  display: flex;
}
.sum-row.total {
  border-top: 0.6mm solid #000;
  padding-top: 1.5mm;
  margin-top: 1mm;
}
.cell {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.cell.letter {
  border: 0.3mm solid #999;
  margin: 0.4mm;
}
.given {
  display: flex;
  flex-wrap: wrap;
  gap: 2mm 6mm;
  justify-content: center;
  align-items: baseline;
}
.clue {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 1.2em;
}
.code {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2mm;
  margin-top: 2mm;
}
.code-row {
  display: flex;
  gap: 2mm;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1mm;
}
.code-letter {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
}
.box {
  border: 0.4mm solid #000;
  border-radius: 1mm;
  box-sizing: border-box;
}
.key-code {
  font-size: 1.2em;
}
.key-sum {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 1.2em;
}
.key-letters {
  display: flex;
  flex-wrap: wrap;
  gap: 2mm 6mm;
  font-family: "Heebo", Arial, sans-serif;
}
</style>
