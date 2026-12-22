<script setup>
import { computed, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { useFillCard } from "../../print/fillCard.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planLeague, sortedTable, TEAM_NAMES as NAMES } from "./football.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.football.v1", () => ({
  message: "2130", // the code: two digits per asked match
  teams: 3,
  names: [...NAMES[lang.value]],
  columns: "auto", // auto | points | full
  layout: "one", // one: the whole table on one page | rows: each team's row on its own card
  answerKey: true,
  phone: false,
  paper: "A6",
  landscape: true, // a short card, like the Timna ones
  seed: 1,
}));
usePageSize(() => s.paper, () => !!s.landscape);

const n = computed(() => (Number(input.teams) === 4 ? 4 : 3));
const plan = computed(() =>
  planLeague({ code: input.message, n: n.value, columns: input.columns, seed: Math.max(1, parseInt(input.seed, 10) || 1) }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const nameOf = (team) => String(input.names?.[team] || "").trim() || NAMES[rtl.value ? "he" : "en"][team];

const rtl = computed(() => lang.value === "he");
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);

const rows = computed(() => (ok.value ? sortedTable(plan.value.rows) : []));
// Each number beside its own team, so the order can't be misread either way round.
const sides = (m) => plan.value.matches[m].map(nameOf);
const questions = computed(() => (ok.value ? plan.value.asked.map((m) => ({ m, sides: sides(m), score: plan.value.results[m] })) : []));
const given = computed(() =>
  ok.value ? Object.entries(plan.value.given || {}).map(([m, score]) => ({ sides: sides(Number(m)), score })) : [],
);
const codeText = computed(() => String(input.message).replace(/\s+/g, ""));

const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
const layout = computed(() => {
  const f = frame.value;
  return { textPt: f.maxPt, top: f.titlePt * PT_TO_MM * 1.9 + f.mark + 4 };
});
// The body fills the card down to the bottom marks; its text grows to fill it.
const bodyStyle = computed(() => ({
  top: mm(layout.value.top),
  bottom: mm(frame.value.mark + 1),
  left: mm(frame.value.mark),
  right: mm(frame.value.mark),
}));
const root = ref(null);
useFillCard(
  root,
  () => ({ min: 7, max: frame.value.maxPt * 1.9 }),
  () => [input, frame.value],
);
const cards = computed(() => rows.value.length + 1);

const problems = computed(() => plan.value.problems);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool" ref="root">
    <aside class="panel">
      <div>
        <h1>{{ t("fb.title") }}</h1>
        <p class="sub">{{ t("fb.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="fb-msg">{{ t("fb.code") }}</label>
        <input id="fb-msg" type="text" dir="ltr" inputmode="numeric" v-model="s.message" />
        <p class="hint">{{ t("fb.codeHint", { max: n === 4 ? 12 : 6 }) }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="fb-teams">{{ t("fb.teams") }}</label>
          <select id="fb-teams" v-model.number="s.teams">
            <option :value="3">{{ t("fb.teams3") }}</option>
            <option :value="4">{{ t("fb.teams4") }}</option>
          </select>
        </div>
        <div>
          <label for="fb-paper">{{ t("fb.paper") }}</label>
          <select id="fb-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label>{{ t("fb.names") }}</label>
        <div class="names">
          <input v-for="k in n" :key="k" type="text" dir="auto" v-model="s.names[k - 1]" :aria-label="t('fb.nameN', { n: k })" />
        </div>
      </div>

      <div class="row">
        <div>
          <label for="fb-cols">{{ t("fb.columns") }}</label>
          <select id="fb-cols" v-model="s.columns">
            <option value="auto">{{ t("fb.columnsAuto") }}</option>
            <option value="points">{{ t("fb.columnsPoints") }}</option>
            <option value="full">{{ t("fb.columnsFull") }}</option>
          </select>
        </div>
        <div>
          <label for="fb-layout">{{ t("fb.layout") }}</label>
          <select id="fb-layout" v-model="s.layout">
            <option value="one">{{ t("fb.layoutOne") }}</option>
            <option value="rows">{{ t("fb.layoutRows") }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("fb.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <template v-if="ok">
          <p>{{ t("fb.summary", { asked: plan.asked.length, n }) }}</p>
          <p v-if="given.length">{{ t("fb.summaryGiven", { k: given.length }) }}</p>
          <p v-if="plan.full">{{ t("fb.summaryFull") }}</p>
        </template>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t(s.layout === "rows" ? "fb.tipRows" : "fb.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <!-- The whole table on one page -->
      <PrintSheet v-if="input.layout === 'one'" :geo="frame" :dir="sheetDir" :title="sheetT('fb.sheet.title')" :label="t('fb.pagePuzzle')">
        <div class="body fit" :style="bodyStyle">
          <p>{{ sheetT("fb.sheet.rules", { n }) }}</p>
          <table class="league">
            <thead>
              <tr>
                <th class="name">{{ sheetT("fb.sheet.team") }}</th>
                <th>{{ sheetT("fb.sheet.played") }}</th>
                <template v-if="plan.full">
                  <th>{{ sheetT("fb.sheet.won") }}</th>
                  <th>{{ sheetT("fb.sheet.drawn") }}</th>
                  <th>{{ sheetT("fb.sheet.lost") }}</th>
                </template>
                <th>{{ sheetT("fb.sheet.for") }}</th>
                <th>{{ sheetT("fb.sheet.against") }}</th>
                <th>{{ sheetT("fb.sheet.points") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.team">
                <td class="name">{{ nameOf(r.team) }}</td>
                <td>{{ r.P }}</td>
                <template v-if="plan.full">
                  <td>{{ r.W }}</td>
                  <td>{{ r.D }}</td>
                  <td>{{ r.L }}</td>
                </template>
                <td>{{ r.GF }}</td>
                <td>{{ r.GA }}</td>
                <td><b>{{ r.Pts }}</b></td>
              </tr>
            </tbody>
          </table>
          <div v-if="given.length" class="given">
            <p><b>{{ sheetT("fb.sheet.known") }}</b></p>
            <p v-for="(g, i) in given" :key="i">{{ g.sides[0] }} <b>{{ g.score[0] }}</b> – {{ g.sides[1] }} <b>{{ g.score[1] }}</b></p>
          </div>
          <div class="questions">
            <p><b>{{ sheetT("fb.sheet.ask") }}</b></p>
            <p v-for="(q, i) in questions" :key="i">{{ i + 1 }}. {{ q.sides[0] }} <span class="blank"></span> – {{ q.sides[1] }} <span class="blank"></span></p>
          </div>
          <p>{{ sheetT("fb.sheet.code") }}</p>
        </div>
      </PrintSheet>

      <!-- Split: a card for each row of the table, and a card with the question -->
      <template v-else>
        <PrintSheet
          v-for="(r, k) in rows" :key="r.team"
          :geo="frame" :dir="sheetDir" :title="sheetT('fb.sheet.title')" :label="t('fb.pageRow', { n: k + 1 })"
        >
          <div class="body fit" :style="bodyStyle">
            <p>{{ sheetT("fb.sheet.rowIntro", { n }) }}</p>
            <div class="row-card">
              <span class="row-name">{{ nameOf(r.team) }}</span>
              <span>{{ sheetT("fb.sheet.rowPlayed", { p: r.P }) }}</span>
              <span v-if="plan.full">{{ sheetT("fb.sheet.rowWdl", { w: r.W, d: r.D, l: r.L }) }}</span>
              <span>{{ sheetT("fb.sheet.rowPoints", { pts: r.Pts }) }}</span>
              <span class="row-goals">{{ sheetT("fb.sheet.rowGoals", { f: r.GF, a: r.GA }) }}</span>
            </div>
              <p class="small">{{ sheetT("fb.sheet.cardKofN", { k: k + 1, n: cards }) }}</p>
          </div>
        </PrintSheet>
        <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('fb.sheet.title')" :label="t('fb.pageQuestion')">
          <div class="body fit" :style="bodyStyle">
            <p>{{ sheetT("fb.sheet.rules", { n }) }}</p>
            <p>{{ sheetT("fb.sheet.collect", { n }) }}</p>
            <div v-if="given.length" class="given">
              <p><b>{{ sheetT("fb.sheet.known") }}</b></p>
              <p v-for="(g, i) in given" :key="i">{{ g.sides[0] }} <b>{{ g.score[0] }}</b> – {{ g.sides[1] }} <b>{{ g.score[1] }}</b></p>
            </div>
            <div class="questions">
              <p><b>{{ sheetT("fb.sheet.ask") }}</b></p>
              <p v-for="(q, i) in questions" :key="i">{{ i + 1 }}. {{ q.sides[0] }} <span class="blank"></span> – {{ q.sides[1] }} <span class="blank"></span></p>
            </div>
            <p>{{ sheetT("fb.sheet.code") }}</p>
            <p class="small">{{ sheetT("fb.sheet.cardKofN", { k: cards, n: cards }) }}</p>
          </div>
        </PrintSheet>
      </template>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('fb.sheet.keyTitle')" :label="t('fb.pageKey')"
      >
        <div class="body fit" data-fit-group="key" :data-fit-max="frame.maxPt * 1.15" :style="bodyStyle">
          <p><b>{{ sheetT("fb.sheet.keyCode") }}</b> <bdi dir="ltr">{{ codeText }}</bdi></p>
          <p><b>{{ sheetT("fb.sheet.keyResults") }}</b></p>
          <p v-for="(score, m) in plan.results" :key="m" :class="{ asked: plan.asked.includes(m) }">
            {{ sides(m)[0] }} {{ score[0] }} – {{ sides(m)[1] }} {{ score[1] }}
            <span v-if="plan.asked.includes(m)"> ({{ sheetT("fb.sheet.keyAsked", { k: plan.asked.indexOf(m) + 1 }) }})</span>
            <span v-else-if="plan.given && plan.given[m]"> ({{ sheetT("fb.sheet.keyGiven") }})</span>
          </p>
          <p class="small">{{ sheetT(plan.full ? "fb.sheet.keyHowFull" : "fb.sheet.keyHow") }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
.names {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  gap: 0.6em;
  font-family: var(--card-font);
  color: var(--card-ink);
  text-align: center;
}
.body p {
  margin: 0;
}
.league {
  border-collapse: collapse;
  font-size: 1.05em;
}
.league th,
.league td {
  border: 0.3mm solid var(--card-rule);
  padding: 1.2mm 2.5mm;
  text-align: center;
}
.league th {
  background: var(--card-tint);
  font-size: 0.85em;
}
.league .name {
  text-align: start;
  font-weight: 700;
}
.small {
  font-size: 0.8em;
  color: #444;
}
.questions,
.given {
  display: flex;
  flex-direction: column;
  gap: 1.5mm;
  align-items: center;
}
.blank {
  display: inline-block;
  width: 1.6em;
  height: 1.4em;
  border: 0.35mm solid var(--card-slot-rule);
  background: var(--card-slot-bg);
  border-radius: 0.25em;
  vertical-align: middle;
  margin-inline: 1mm;
}
/* One row of the table, as on the Timna cards: a white strip in a tinted panel. */
.row-card {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.3em 0.9em;
  border: 0.4mm solid var(--card-rule);
  border-radius: 0.45em;
  padding: 0.55em 1em;
  font-size: 1.15em;
  background: #fff;
  box-shadow: 0 0 0 0.5em var(--card-panel), 0 0 0 calc(0.5em + 0.3mm) var(--card-panel-rule);
  margin: 0.6em 0;
}
.row-name {
  font-weight: 800;
  color: var(--card-accent);
}
.row-goals {
  font-weight: 700;
  background: var(--card-tint);
  padding: 0.1em 0.5em;
  border-radius: 0.25em;
}
.asked {
  font-weight: 700;
}
</style>
