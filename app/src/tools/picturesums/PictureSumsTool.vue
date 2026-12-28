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
import { LEVELS, planPictureSums, SETS } from "./picturesums.js";
import { pictureSumsDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.picture-sums.v1", () => pictureSumsDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() =>
  planPictureSums({ code: input.code, level: input.level, set: input.set, seed: Math.max(1, parseInt(input.seed, 10) || 1) }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));

// The sums fill the page: the picture size follows the longest sum and their number.
const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const titleTop = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const top = input.title.trim() ? titleTop : f.mark + 3;
  const w = f.frameW - 2 * f.mark;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.5;
  const rows = plan.value.equations.length;
  const longest = Math.max(3, ...plan.value.equations.map((e) => e.tokens.length + 2));
  const codeW = Math.max(3, plan.value.codeRow.length);
  // Height: the ask line, the sums, a gap and the code row (picture and box).
  const avail = f.frameH - top - f.mark - lineMm * 3 - 8;
  const byH = avail / (rows * 1.45 + 2.6);
  const byW = Math.min(w / (longest * 1.25), w / (codeW * 1.5));
  const pic = Math.max(6, Math.min(20, byH, byW));
  return { top, textPt, pic };
});

const codeText = computed(() => plan.value.codeRow.map((i) => plan.value.values[i]).join(""));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("ps.title") }}</h1>
        <p class="sub">{{ t("ps.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="ps-code">{{ t("ps.code") }}</label>
        <input id="ps-code" type="text" dir="ltr" inputmode="numeric" v-model="s.code" />
        <p class="hint">{{ t("ps.codeHint") }}</p>
      </div>

      <div>
        <label for="ps-level">{{ t("ps.level") }}</label>
        <select id="ps-level" v-model="s.level">
          <option v-for="l in LEVELS" :key="l" :value="l">{{ t(`ps.level.${l}`) }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ps-set">{{ t("ps.set") }}</label>
          <select id="ps-set" v-model="s.set">
            <option v-for="(_, name) in SETS" :key="name" :value="name">{{ t(`ps.set.${name}`) }}</option>
          </select>
        </div>
        <div>
          <label for="ps-paper">{{ t("ps.paper") }}</label>
          <select id="ps-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="ps-title">{{ t("ps.sheetTitle") }}</label>
        <input id="ps-title" type="text" dir="auto" v-model="s.title" :placeholder="t('ps.sheetTitleHint')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ps.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("ps.summary", { n: plan.equations.length, k: plan.pictures.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("ps.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('ps.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="ask">{{ t("ps.sheet.ask") }}</p>
          <!-- Sums read left to right in every language. -->
          <div class="sums" dir="ltr" data-fig="sums" :style="{ fontSize: mm(layout.pic) }">
            <div v-for="(e, i) in plan.equations" :key="i" class="sum">
              <template v-for="(tok, j) in e.tokens" :key="j">
                <span v-if="j % 2 === 0" class="pic">{{ plan.pictures[tok] }}</span>
                <span v-else class="op">{{ tok }}</span>
              </template>
              <span class="op">=</span>
              <span class="num">{{ e.result }}</span>
            </div>
          </div>
          <div class="code">
            <span class="code-label">{{ t("ps.sheet.code") }}</span>
            <div class="code-row" dir="ltr">
              <span v-for="(p, i) in plan.codeRow" :key="i" class="slot" :style="{ width: mm(layout.pic * 1.25) }">
                <span class="pic" :style="{ fontSize: mm(layout.pic * 0.9) }">{{ plan.pictures[p] }}</span>
                <span class="box" :style="{ width: mm(layout.pic * 1.1), height: mm(layout.pic * 1.1) }" />
              </span>
            </div>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('ps.sheet.keyTitle')" :label="t('ps.pageKey')">
        <div class="body" :style="{ top: mm(frame.titlePt * PT_TO_MM * 1.9 + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="key-code"><b>{{ t("ps.sheet.code") }}</b> <span dir="ltr">{{ codeText }}</span></p>
          <p>{{ t("ps.sheet.keyHow") }}</p>
          <div class="values" dir="ltr">
            <span v-for="(p, i) in plan.pictures" :key="i">{{ p }} = {{ plan.values[i] }}</span>
          </div>
          <div class="sums small" dir="ltr">
            <div v-for="(e, i) in plan.equations" :key="i" class="sum">
              <template v-for="(tok, j) in e.tokens" :key="j">
                <span v-if="j % 2 === 0">{{ plan.values[tok] }}</span>
                <span v-else class="op">{{ tok }}</span>
              </template>
              <span class="op">=</span>
              <span>{{ e.result }}</span>
            </div>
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
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.ask {
  text-align: center;
  color: #333;
}
.sums {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45em;
  line-height: 1;
}
.sum {
  display: flex;
  align-items: center;
  gap: 0.22em;
}
.pic {
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", "DejaVu Sans", sans-serif;
  line-height: 1;
}
.op {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 0.8em;
  padding: 0 0.08em;
}
.num {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 0.85em;
}
.code {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2mm;
  margin-top: 3mm;
}
.code-label {
  font-weight: 700;
}
.code-row {
  display: flex;
  gap: 2mm;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5mm;
}
.box {
  border: 0.4mm solid #000;
  border-radius: 1mm;
  box-sizing: border-box;
}
.key-code {
  font-size: 1.2em;
}
.values {
  display: flex;
  flex-wrap: wrap;
  gap: 3mm 6mm;
  font-size: 1.2em;
}
.small {
  font-size: 1em;
  align-items: flex-start;
}
</style>
