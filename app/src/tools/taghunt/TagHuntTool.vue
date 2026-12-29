<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { MAX_PIECES, huntOk, planHunt } from "./taghunt.js";
import { tagHuntDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.tag-hunt.v1", () => tagHuntDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() => planHunt({ code: input.code, marks: input.marks }));
const ok = computed(() => huntOk(plan.value));
const warnings = computed(() => plan.value.problems.filter((p) => p.level !== "info"));
const notes = computed(() => plan.value.problems.filter((p) => p.level === "info"));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));

const frame = computed(() => sheetGeometry(input.paper));
const textPt = computed(() => Math.min(12, frame.value.maxPt));
const titleTop = computed(() => frame.value.titlePt * PT_TO_MM * 1.9 + frame.value.mark + 2);
const inner = computed(() => frame.value.frameW - 2 * frame.value.mark);
// The order card: one column per sign, as wide as fits (at most 24 mm).
const cell = computed(() => Math.min(24, (inner.value - 2 * (plan.value.pieces.length - 1)) / Math.max(1, plan.value.pieces.length)));
// Cards to hide: two to a row, the size of a playing card at most.
const cardW = computed(() => Math.min(60, (inner.value - 6) / 2));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("th.title") }}</h1>
        <p class="sub">{{ t("th.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="th-code">{{ t("th.code") }}</label>
          <input id="th-code" type="text" dir="ltr" v-model="s.code" autocomplete="off" />
          <p class="hint">{{ t("th.codeHint", { max: MAX_PIECES }) }}</p>
        </div>
        <div>
          <label for="th-marks">{{ t("th.marks") }}</label>
          <input id="th-marks" type="text" dir="ltr" v-model="s.marks" autocomplete="off" />
          <p class="hint">{{ t("th.marksHint") }}</p>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.phone" /> {{ t("th.phone") }}</label>
        <p v-if="s.phone" class="hint">{{ t("th.phoneHint") }}</p>
        <label><input type="checkbox" v-model="s.cards" /> {{ t("th.cards") }}</label>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="th-title">{{ t("th.sheetTitle") }}</label>
          <input id="th-title" type="text" dir="auto" v-model="s.title" :placeholder="t('th.sheet.title')" />
        </div>
        <div>
          <label for="th-paper">{{ t("th.paper") }}</label>
          <select id="th-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("th.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("th.summary", { n: plan.pieces.length }) }}</p>
        <p v-for="(p, i) in [...warnings, ...notes]" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("th.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim() || t('th.sheet.title')" :label="t('th.pageCard')">
        <div class="sheet-body" :style="{ top: mm(titleTop), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="rules">{{ t(input.phone ? "th.sheet.rulesTags" : "th.sheet.rulesCards") }} {{ t("th.sheet.order") }}</p>
          <div class="order" dir="ltr">
            <div v-for="p in plan.pieces" :key="p.k" class="slot" :style="{ width: mm(cell) }">
              <span class="mark" :style="{ fontSize: mm(cell * 0.55) }">{{ p.mark }}</span>
              <span class="box" :style="{ width: mm(cell * 0.75), height: mm(cell * 0.75) }"><small>{{ p.k + 1 }}</small></span>
            </div>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.cards" :geo="frame" :dir="sheetDir" :label="t('th.pageCards')">
        <p class="cut-note" :style="{ top: mm(frame.mark), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">✂ {{ t("th.sheet.cut") }}</p>
        <div class="cards" :style="{ top: mm(frame.mark + 10), left: mm(frame.mark), right: mm(frame.mark) }">
          <div v-for="p in plan.pieces" :key="p.k" class="card" :style="{ width: mm(cardW), height: mm(cardW * 0.62) }">
            <span class="mark" :style="{ fontSize: mm(cardW * 0.2) }">{{ p.mark }}</span>
            <span class="value" :style="{ fontSize: mm(cardW * 0.24) }">{{ p.value }}</span>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('th.sheet.keyTitle')" :label="t('th.pageKey')">
        <div class="sheet-body key" :style="{ top: mm(titleTop + 2), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p class="key-code"><b>{{ t("th.sheet.keyCode") }}</b> <span dir="ltr">{{ plan.code }}</span></p>
          <p>{{ t("th.sheet.keyWhere") }}</p>
          <ul class="where">
            <li v-for="p in plan.pieces" :key="p.k"><span class="pair" dir="ltr">{{ p.mark }} = <b>{{ p.value }}</b></span><span class="line"></span></li>
          </ul>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.sheet-body {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 6mm;
  font-family: "Heebo", Arial, sans-serif;
}
.sheet-body p {
  margin: 0;
}
.rules {
  line-height: 1.5;
}
.order {
  display: flex;
  justify-content: center;
  gap: 2mm;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2mm;
}
.mark {
  line-height: 1;
}
.box {
  position: relative;
  border: 0.4mm solid #000;
  border-radius: 1.2mm;
  box-sizing: border-box;
}
.box small {
  position: absolute;
  top: 0.4mm;
  left: 1mm;
  font-size: 0.65em;
}
.cut-note {
  position: absolute;
  margin: 0;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
}
.cards {
  position: absolute;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6mm;
  direction: ltr;
}
.card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5mm;
  border: 0.3mm dashed #000;
  border-radius: 2mm;
  box-sizing: border-box;
  font-family: "Heebo", Arial, sans-serif;
}
.value {
  font-weight: 800;
  line-height: 1;
}
.key-code {
  font-size: 1.25em;
}
.where {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4mm;
}
.where li {
  display: flex;
  align-items: flex-end;
  gap: 3mm;
}
.pair {
  white-space: nowrap;
}
.line {
  flex: 1;
  border-bottom: 0.25mm solid #888;
}
</style>
