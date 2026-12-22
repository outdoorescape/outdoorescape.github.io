<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import MatchEquation from "./MatchEquation.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planMatchsticks } from "./matchstick.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.matchstick.v1", () => ({
  code: "472",
  kind: "move", // move | remove | add | mix
  ops: "both", // both | plus | minus
  title: "",
  answerKey: true,
  phone: false,
  paper: "A4",
  seed: 1,
}));

usePageSize(() => s.paper);

const plan = computed(() => planMatchsticks({ code: input.code, kind: input.kind, ops: input.ops, seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const warnings = computed(() => plan.value.problems.filter((p) => p.level !== "info"));
const notes = computed(() => plan.value.problems.filter((p) => p.level === "info"));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));

// Rows: a number, the equation, the instruction and a box for the digit.
// Each row can be cut out as a card along the dashed lines.
const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.45;
  const titleTop = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const top = input.title.trim() ? titleTop : f.mark + 3;
  const w = f.frameW - 2 * f.mark;
  const side = 2 * lineMm + 16; // number and digit box
  // An equation is about 6.9 match lengths wide. Matches shrink (to 8 mm)
  // so the cards take as few pages as they can, then grow to fill them.
  const avail = f.frameH - top - f.mark - lineMm - 4;
  const rowOf = (L) => 2 * L + L * 0.6 + lineMm + 7;
  const fitOf = (L) => Math.max(1, Math.floor(avail / rowOf(L)));
  const maxL = Math.max(5, Math.min(15, (w - side) / 6.9));
  const n = Math.max(1, plan.value.cards.length);
  const fewest = Math.ceil(n / fitOf(Math.min(8, maxL)));
  let L = maxL;
  while (L > Math.min(8, maxL) && fitOf(L) * fewest < n) L -= 0.25;
  const rowH = rowOf(L);
  const perPage = Math.ceil(n / fewest);
  return { textPt, lineMm, top, L, rowH, perPage };
});
const pages = computed(() => {
  const out = [];
  const cards = plan.value.cards.map((c, i) => ({ ...c, n: i + 1 }));
  for (let i = 0; i < cards.length; i += layout.value.perPage) out.push(cards.slice(i, i + layout.value.perPage));
  return out;
});
const codeText = computed(() => plan.value.cards.map((c) => c.digit).join(""));
const show = (e) => `${e.a} ${e.plus ? "+" : "−"} ${e.b} = ${e.c}`;

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("mt.title") }}</h1>
        <p class="sub">{{ t("mt.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="mt-code">{{ t("mt.code") }}</label>
        <input id="mt-code" type="text" dir="ltr" inputmode="numeric" v-model="s.code" />
        <p class="hint">{{ t("mt.codeHint") }}</p>
      </div>

      <div class="row">
        <div>
          <label for="mt-kind">{{ t("mt.kind") }}</label>
          <select id="mt-kind" v-model="s.kind">
            <option value="move">{{ t("mt.kind.move") }}</option>
            <option value="remove">{{ t("mt.kind.remove") }}</option>
            <option value="add">{{ t("mt.kind.add") }}</option>
            <option value="mix">{{ t("mt.kind.mix") }}</option>
          </select>
        </div>
        <div>
          <label for="mt-ops">{{ t("mt.ops") }}</label>
          <select id="mt-ops" v-model="s.ops">
            <option value="both">{{ t("mt.ops.both") }}</option>
            <option value="plus">{{ t("mt.ops.plus") }}</option>
            <option value="minus">{{ t("mt.ops.minus") }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="mt-title">{{ t("mt.sheetTitle") }}</label>
          <input id="mt-title" type="text" dir="auto" v-model="s.title" :placeholder="t('mt.sheetTitleHint')" />
        </div>
        <div>
          <label for="mt-paper">{{ t("mt.paper") }}</label>
          <select id="mt-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("mt.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("mt.summary", { n: plan.cards.length, pages: pages.length }) }}</p>
        <p v-for="(p, i) in [...warnings, ...notes]" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("mt.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="(cards, p) in pages" :key="p"
        :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('mt.pagePuzzle', { n: p + 1, of: pages.length })"
      >
        <div class="list" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <div v-for="c in cards" :key="c.n" class="card" :style="{ height: mm(layout.rowH) }">
            <span class="num">{{ c.n }}</span>
            <div class="middle">
              <span class="ask">{{ t(`mt.sheet.${c.kind}`) }}</span>
              <MatchEquation :slots="c.slots" :L="layout.L" :data-fig="`eq-${c.n}`" />
            </div>
            <span class="box" :style="{ width: mm(layout.lineMm + 6), height: mm(layout.lineMm + 6) }" />
          </div>
          <p class="foot">{{ t("mt.sheet.foot") }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="t('mt.sheet.keyTitle')" :label="t('mt.pageKey')"
      >
        <div class="key" :style="{ top: mm(frame.titlePt * PT_TO_MM * 1.9 + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="code"><b>{{ t("mt.sheet.code") }}</b> <span dir="ltr">{{ codeText }}</span></p>
          <div v-for="(c, i) in plan.cards" :key="i" class="key-row">
            <span class="num">{{ i + 1 }}</span>
            <MatchEquation :slots="c.fix.slots" :fix="c.fix" :L="Math.min(layout.L, 6)" />
            <span dir="ltr" class="eqs">{{ show(c.eq) }} → {{ show(c.solved) }}</span>
          </div>
          <p class="foot">{{ t("mt.sheet.keyFoot") }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.list,
.key {
  position: absolute;
  font-family: "Heebo", Arial, sans-serif;
}
.card {
  display: flex;
  align-items: center;
  gap: 4mm;
  border-bottom: 0.3mm dashed #999;
  box-sizing: border-box;
}
.card:first-child {
  border-top: 0.3mm dashed #999;
}
.num {
  font-weight: 700;
  font-size: 1.3em;
  min-width: 1.4em;
  text-align: center;
}
.middle {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5mm;
}
.ask {
  font-size: 0.85em;
  color: #333;
}
.box {
  border: 0.4mm solid #000;
  border-radius: 1mm;
  flex: none;
}
.foot {
  margin: 3mm 0 0;
  font-size: 0.85em;
  color: #444;
  text-align: center;
}
.key {
  display: flex;
  flex-direction: column;
  gap: 2.5mm;
}
.key p {
  margin: 0;
}
.key-row {
  display: flex;
  align-items: center;
  gap: 5mm;
}
.eqs {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 0.9em;
}
.code {
  font-size: 1.2em;
}
</style>
