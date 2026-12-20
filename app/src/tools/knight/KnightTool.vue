<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import KnightBoard from "./KnightBoard.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planKnight, SIZES, squareName } from "./knight.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: "מתחת לסלע" },
  en: { message: "Under the rock" },
};

const { s, input, reset, flush } = useToolSettings(props.settingsKey || "outdoorescape.knight.v1", () => ({
  ...DEFAULTS[lang.value],
  size: "",
  decoys: "some",
  start: "star",
  instructions: true,
  answerKey: true,
  paper: "A5",
  seed: 1,
}));

usePageSize(() => s.paper);

const plan = computed(() =>
  planKnight({
    message: input.message,
    size: parseInt(input.size, 10) || 0,
    decoys: input.decoys,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);

const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.5;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 4;
  const w = f.frameW - 2 * f.mark;
  const notes = input.instructions ? 3 * lineMm + 4 : lineMm + 2;
  const h = f.frameH - top - f.mark - notes - 4;
  const n = plan.value.n || 8;
  const units = n + (coords.value ? 1.1 : 0);
  const cell = Math.min(22, w / units, h / units);
  const keyH = f.frameH - top - f.mark - (2 * lineMm + 4) - 4;
  const keyCell = Math.min(22, w / units, keyH / units);
  return { textPt, top, cell, keyCell };
});
const coords = computed(() => input.start === "coord");
const startName = computed(() => (ok.value ? squareName(plan.value.n, plan.value.start) : ""));

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && layout.value.cell < 7) list.push({ level: "warning", code: "kn-small-cells", cell: layout.value.cell.toFixed(1) });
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
        <h2>{{ t("kn.title") }}</h2>
        <p class="sub">{{ t("kn.intro") }}</p>
      </div>

      <div>
        <label for="kn-msg">{{ t("kn.message") }}</label>
        <input id="kn-msg" type="text" dir="auto" v-model="s.message" />
        <p class="hint">{{ t("kn.messageHint") }}</p>
      </div>

      <div class="row">
        <div>
          <label for="kn-size">{{ t("kn.size") }}</label>
          <select id="kn-size" v-model="s.size">
            <option value="">{{ t("kn.sizeAuto") }}</option>
            <option v-for="n in SIZES" :key="n" :value="String(n)">{{ n }}×{{ n }}</option>
          </select>
        </div>
        <div>
          <label for="kn-paper">{{ t("kn.paper") }}</label>
          <select id="kn-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="kn-decoys">{{ t("kn.decoys") }}</label>
          <select id="kn-decoys" v-model="s.decoys">
            <option value="none">{{ t("kn.decoysNone") }}</option>
            <option value="some">{{ t("kn.decoysSome") }}</option>
            <option value="all">{{ t("kn.decoysAll") }}</option>
          </select>
        </div>
        <div>
          <label for="kn-start">{{ t("kn.start") }}</label>
          <select id="kn-start" v-model="s.start">
            <option value="star">{{ t("kn.startStar") }}</option>
            <option value="coord">{{ t("kn.startCoord") }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("kn.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("kn.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <button @click="reset">{{ t("common.reset") }}</button>
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("kn.summary", { n: plan.n, letters: plan.letters.length }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("kn.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('kn.sheet.title')" :label="t('kn.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p v-if="input.instructions" class="notes">{{ sheetT("kn.sheet.how") }}</p>
          <p class="notes start">{{ coords ? sheetT("kn.sheet.startAt", { square: startName }) : sheetT("kn.sheet.startStar") }}</p>
          <KnightBoard :plan="plan" :cell="layout.cell" :labels="coords" :star="!coords" />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('kn.sheet.keyTitle')" :label="t('kn.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p><b>{{ sheetT("kn.sheet.message") }}</b> {{ input.message.trim() }}</p>
          <p class="hint-small">{{ sheetT("kn.sheet.keyHow", { square: startName }) }}</p>
          <KnightBoard :plan="plan" :cell="layout.keyCell" :labels="coords" star solution />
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
  font-family: "Frank Ruhl Libre", "David", serif;
}
.body p {
  margin: 0;
}
.notes {
  text-align: center;
}
.start {
  font-weight: 700;
}
.hint-small {
  font-size: 0.85em;
  color: #444;
}
</style>
