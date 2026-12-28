<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { LEVELS, MODES, planTrickText, TILT, tiltBands, TRICKTEXT_DEFAULTS as DEFAULTS } from "./tricktext.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.trick-text.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  mode: "tilt",
  level: "medium",
  hint: "gentle",
  title: "",
  answerKey: true,
  paper: "A4",
}));

usePageSize(() => s.paper);

const plan = computed(() => planTrickText({ message: input.message, mode: input.mode, level: input.level }));
const tilt = computed(() => TILT[input.level] || TILT.easy);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const rtl = computed(() => /[\u0590-\u05FF]/.test(input.message) || (!input.message && lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The sheet speaks the message's language (Hebrew, Spanish or English).
const msgLang = computed(() => (rtl.value ? "he" : sheetLang(input.message, lang.value === "es" ? "es" : "en") === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(msgLang.value, key, params);

const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const titleTop = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const top = input.title.trim() ? titleTop : f.mark + 4;
  const w = f.frameW - 2 * f.mark - 4;
  const textPt = f.maxPt;
  const hintMm = input.hint === "none" ? 0 : textPt * PT_TO_MM * 2.4;
  const h = f.frameH - top - f.mark - hintMm - 4;
  // Mirrored text: as large as the longest line and the number of lines allow.
  const n = Math.max(1, plan.value.lines.length);
  const byW = w / (Math.max(4, plan.value.longest) * 0.72);
  const byH = h / (n * 1.3);
  const bigMm = Math.max(5, Math.min(byW, byH, 40));
  return { top, w, h, textPt, bigMm };
});

const bands = computed(() => tiltBands({ lines: plan.value.lines, width: layout.value.w, height: layout.value.h, stretch: tilt.value.stretch }));
const lineLength = computed(() => layout.value.w);
const lineTurn = (b, i) => (tilt.value.turn && i % 2 ? `rotate(180 ${lineLength.value / 2} ${b.y + b.band / 2})` : "");
// A line of text at size F reaches about 0.95F above its baseline (tall
// letters like ל) and 0.25F below (ף, ן, g): the band holds all of that.
const F = 10;
const stretchOf = (b) => b.band / (F * 1.2);
const baselineOf = (b) => b.y + F * 0.95 * stretchOf(b);

// Which way to read it, for the hint and the answer key.
const how = computed(() => {
  if (input.mode === "tilt") return tilt.value.turn && plan.value.lines.length > 1 ? "tiltTurn" : "tilt";
  return input.level === "hard" && plan.value.lines.length > 1 ? "mix" : input.mode;
});
const hintText = computed(() => (input.hint === "none" ? "" : sheetT(`tt.sheet.${input.hint}.${how.value}`)));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("tt.title") }}</h1>
        <p class="sub">{{ t("tt.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="tt-msg">{{ t("tt.message") }}</label>
        <textarea id="tt-msg" dir="auto" rows="3" v-model="s.message" />
        <p class="hint">{{ t("tt.messageHint") }}</p>
      </div>

      <div>
        <label for="tt-mode">{{ t("tt.mode") }}</label>
        <select id="tt-mode" v-model="s.mode">
          <option v-for="m in MODES" :key="m" :value="m">{{ t(`tt.mode.${m}`) }}</option>
        </select>
        <p class="hint">{{ t(`tt.how.${s.mode}`) }}</p>
      </div>

      <div>
        <label for="tt-level">{{ t("tt.level") }}</label>
        <select id="tt-level" v-model="s.level">
          <option v-for="l in LEVELS" :key="l" :value="l">{{ t(`tt.level.${s.mode === "tilt" ? "tilt" : "mirror"}.${l}`) }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="tt-hint">{{ t("tt.hint") }}</label>
          <select id="tt-hint" v-model="s.hint">
            <option value="none">{{ t("tt.hintNone") }}</option>
            <option value="gentle">{{ t("tt.hintGentle") }}</option>
            <option value="explicit">{{ t("tt.hintExplicit") }}</option>
          </select>
        </div>
        <div>
          <label for="tt-paper">{{ t("tt.paper") }}</label>
          <select id="tt-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="tt-title">{{ t("tt.sheetTitle") }}</label>
        <input id="tt-title" type="text" dir="auto" v-model="s.title" :placeholder="t('tt.sheetTitleHint')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("tt.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("tt.summary", { n: plan.lines.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('tt.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark + 2), right: mm(frame.mark + 2), fontSize: `${layout.textPt}pt` }">
          <svg
            v-if="input.mode === 'tilt'"
            class="tilt"
            :width="mm(layout.w)" :height="mm(layout.h)" :viewBox="`0 0 ${layout.w} ${layout.h}`"
          >
            <g>
              <g v-for="(b, i) in bands" :key="i" :transform="lineTurn(b, i)">
                <text
                  :transform="`translate(${lineLength / 2} ${baselineOf(b)}) scale(1 ${stretchOf(b)})`"
                  :font-size="F" text-anchor="middle" :direction="sheetDir"
                  :textLength="b.w" lengthAdjust="spacingAndGlyphs"
                >{{ b.text }}</text>
              </g>
            </g>
          </svg>
          <div
            v-else
            class="mirror"
            :style="{ height: mm(layout.h), fontSize: mm(layout.bigMm) }"
          >
            <div v-for="(l, i) in plan.lines" :key="i" :dir="sheetDir" :class="plan.looks[i]">{{ l }}</div>
          </div>
          <p v-if="hintText" class="hint-line">{{ hintText }}</p>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="sheetT('tt.sheet.keyTitle')" :label="t('tt.pageKey')">
        <div class="body" :style="{ top: mm(frame.titlePt * PT_TO_MM * 1.9 + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="key-msg"><b>{{ sheetT("tt.sheet.message") }}</b></p>
          <p v-for="(l, i) in plan.lines" :key="i" class="key-line">{{ l }}</p>
          <p class="key-how">{{ sheetT(`tt.sheet.explicit.${how}`) }}</p>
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
.tilt text {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #000;
}
.mirror {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  line-height: 1.25;
  font-weight: 700;
  text-align: center;
  white-space: pre;
}
.mirror .mirror {
  transform: scaleX(-1);
}
.mirror .flip {
  transform: scaleY(-1);
}
.hint-line {
  font-style: italic;
  color: #333;
  text-align: center;
}
.key-msg {
  font-size: 1.1em;
  align-self: stretch;
}
.key-line {
  font-size: 1.6em;
  font-weight: 700;
}
.key-how {
  color: #444;
  font-size: 0.9em;
}
</style>
