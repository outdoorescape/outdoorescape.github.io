<script setup>
import { computed } from "vue";
import "./messages.js";
import CubeNet from "./CubeNet.vue";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { alphabetOf } from "../../alphabets.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { MAX_CHARS, NET_MARGIN, planCube } from "./cube.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: "סלע" },
  en: { message: "ROCK" },
  es: { message: "ROCA" },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.cube.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  decoys: false,
  hint: "gentle",
  title: "",
  answerKey: true,
  paper: "A4",
  seed: 1,
}));

usePageSize(() => s.paper);

const rtl = computed(() => /[\u0590-\u05FF]/.test(input.message) || (!input.message && lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The page's language: Hebrew, else Spanish or English by the message (or the studio's language).
const pageLang = computed(() => (rtl.value ? "he" : input.message.trim() ? sheetLang(input.message) : lang.value === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(pageLang.value, key, params);

const plan = computed(() =>
  planCube({
    message: input.message,
    rtl: rtl.value,
    decoys: input.decoys,
    alphabet: alphabetOf(pageLang.value),
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

// The net as large as the page allows, but a cube no bigger than 7 cm.
const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const titleTop = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const top = input.title.trim() ? titleTop : f.mark + 3;
  const textPt = f.maxPt;
  const hintMm = input.hint === "none" ? 0 : textPt * PT_TO_MM * 2.6;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - hintMm - 4;
  const cols = Math.max(1, ...plan.value.net.map(([c]) => c + 1));
  const rows = Math.max(1, ...plan.value.net.map(([, r]) => r + 1));
  // Turn a wide net on its side when the page is tall, to make it bigger.
  const cell = Math.min(70, w / (cols + 2 * NET_MARGIN), h / (rows + 2 * NET_MARGIN));
  return { top, textPt, cell };
});

const hintText = computed(() => (input.hint === "none" ? "" : sheetT(`cube.sheet.${input.hint}`)));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("cube.title") }}</h1>
        <p class="sub">{{ t("cube.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="cube-msg">{{ t("cube.message") }}</label>
        <input id="cube-msg" type="text" dir="auto" v-model="s.message" />
        <p class="hint">{{ t("cube.messageHint", { max: MAX_CHARS }) }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="cube-hint">{{ t("cube.hint") }}</label>
          <select id="cube-hint" v-model="s.hint">
            <option value="none">{{ t("cube.hintNone") }}</option>
            <option value="gentle">{{ t("cube.hintGentle") }}</option>
            <option value="explicit">{{ t("cube.hintExplicit") }}</option>
          </select>
        </div>
        <div>
          <label for="cube-paper">{{ t("cube.paper") }}</label>
          <select id="cube-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="cube-title">{{ t("cube.sheetTitle") }}</label>
        <input id="cube-title" type="text" dir="auto" v-model="s.title" :placeholder="t('cube.sheetTitleHint')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.decoys" /> {{ t("cube.decoys") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("cube.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("cube.summary") }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("cube.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('cube.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <CubeNet :plan="plan" :cell="layout.cell" :dir="sheetDir" :glue="sheetT('cube.sheet.glue')" />
          <p v-if="hintText" class="hint-line">{{ hintText }}</p>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="sheetT('cube.sheet.keyTitle')" :label="t('cube.pageKey')">
        <div class="body" :style="{ top: mm(frame.titlePt * PT_TO_MM * 1.9 + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="key-msg"><b>{{ sheetT("cube.sheet.message") }}</b> {{ input.message.replace(/\s+/g, "") }}</p>
          <p class="key-how">{{ sheetT("cube.sheet.keyHow") }}</p>
          <CubeNet :plan="plan" :cell="Math.min(layout.cell, 32)" :dir="sheetDir" numbers />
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
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.hint-line {
  font-style: italic;
  color: #333;
  text-align: center;
}
.key-msg {
  font-size: 1.2em;
  align-self: stretch;
}
.key-how {
  color: #444;
  font-size: 0.9em;
  align-self: stretch;
}
</style>
