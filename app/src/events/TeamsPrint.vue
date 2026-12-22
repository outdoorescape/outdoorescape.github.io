<script setup>
// The print of all the teams' games together. hide: one sheet saying what
// every team finds at each hiding place. cards: every team's cards, sorted
// by hiding place, to walk round once with one pile.
import { computed, provide } from "vue";
import "./messages.js";
import PrintSheet from "../components/PrintSheet.vue";
import StationFrame from "./StationFrame.vue";
import TeamScope from "./TeamScope.vue";
import { lang, t } from "../i18n.js";
import { mm, PT_TO_MM, sheetGeometry } from "../print/paper.js";
import { challengeOf, events, gameTheme, stationKey } from "./events.js";
import { hidingPlan, teamGroup } from "./teams.js";

const props = defineProps({
  group: { type: String, required: true },
  kind: { type: String, required: true }, // hide | cards
});
const games = computed(() => teamGroup(events, props.group));
const plan = computed(() => hidingPlan(games.value));
provide("cardTheme", games.value[0] ? gameTheme(games.value[0]) : null);
const name = computed(() => (games.value[0]?.page?.title || games.value[0]?.name || "").split(" · ")[0]);
const geo = sheetGeometry("A4");
const dir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const titleMm = geo.titlePt * PT_TO_MM * 1.9;
const printNow = () => window.print();
// The cards, place by place: at each place, one card for each team.
const cards = computed(() =>
  plan.value.rows.flatMap((row) =>
    row.cards.filter(Boolean).map((c) => ({ ...c, place: row.place, challenge: challengeOf(c.st) })).filter((c) => c.challenge?.component),
  ),
);
</script>

<template>
  <p v-if="!games.length" class="missing">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
  <div v-else class="bundle">
    <div class="bar">
      <a :href="`#/event/${games[0].id}`">{{ lang === "he" ? "→" : "←" }} {{ t("ev.back", { name: games[0].name }) }}</a>
      <strong>{{ kind === "hide" ? t("ev.teamsHide") : t("ev.teamsCards") }}</strong>
      <span class="wait">{{ kind === "hide" ? t("ev.teamsHideHint") : t("ev.teamsCardsHint") }}</span>
      <button class="primary" @click="printNow">🖨 {{ t("ev.printNow") }}</button>
    </div>

    <div v-if="kind === 'hide'" class="pages">
      <PrintSheet :geo="geo" :dir="dir" :title="t('ev.teamsHideTitle', { name })" role="key">
        <div class="hide-sheet" :style="{ top: mm(titleMm + geo.mark + 4), left: mm(geo.mark), right: mm(geo.mark) }">
          <table>
            <thead>
              <tr>
                <th>{{ t("ev.teamsPlace") }}</th>
                <th v-for="g in games" :key="g.id" class="team" :style="{ '--team': g.team.colour }">
                  <span class="chip">{{ g.team.mark }} {{ g.team.name }}</span>
                </th>
                <th class="box">✓</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in plan.rows" :key="row.place">
                <td class="place">{{ row.place }}</td>
                <td v-for="(c, k) in row.cards" :key="k">
                  <template v-if="c">
                    <b>{{ t("ev.teamsCard", { n: c.n }) }}</b> {{ c.st.icon }} {{ c.st.title }}
                  </template>
                  <span v-else class="none">—</span>
                </td>
                <td class="box">☐</td>
              </tr>
              <tr v-if="plan.end" class="end">
                <td class="place">{{ plan.end.box ? t("ev.teamsBox") : plan.end.treasure }}</td>
                <td :colspan="games.length + 1">
                  {{ plan.end.box ? t("ev.teamsBoxCode", { code: plan.end.box }) : t("ev.teamsTreasure") }}
                </td>
              </tr>
            </tbody>
          </table>
          <p class="note">{{ t("ev.teamsHideNote") }}</p>
        </div>
      </PrintSheet>
    </div>

    <template v-else>
      <TeamScope v-for="c in cards" :key="`${c.event.id}-${c.st.id}`" :event="c.event">
        <StationFrame
          :number="c.n"
          :component="c.challenge.component"
          :settings-key="stationKey(c.event.id, c.st.id)"
          :tag="c.event.stationTags !== false"
          role="puzzle"
          :places="[c.place]"
          :night="!!c.st.night"
        />
      </TeamScope>
    </template>
  </div>
</template>

<style scoped>
.bar {
  position: sticky;
  top: var(--bar-h, 52px);
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 18px;
  background: var(--tint);
  border-bottom: 1px solid var(--border);
  font-size: 14px;
}
.bar a {
  color: var(--rock);
  font-weight: 600;
  text-decoration: none;
}
.wait {
  color: var(--muted);
  flex: 1;
}
.hide-sheet {
  position: absolute;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 11pt;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  border: 0.3mm solid #999;
  padding: 2.5mm;
  text-align: start;
  vertical-align: top;
}
th {
  background: #eee;
}
.chip {
  display: inline-block;
  padding: 0.5mm 2.5mm;
  border-radius: 999px;
  background: var(--team);
  color: #fff;
  white-space: nowrap;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.place {
  font-weight: 700;
}
.box {
  text-align: center;
  width: 8mm;
}
.none {
  color: #999;
}
.end td {
  background: #f6f1e7;
  font-weight: 700;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.note {
  margin: 4mm 0 0;
  font-size: 10pt;
  color: #444;
}
.missing {
  padding: 40px;
}
@media print {
  .bar {
    display: none;
  }
}
</style>
