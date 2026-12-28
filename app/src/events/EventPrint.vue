<script setup>
// An event's print packet. players: every station's puzzle pages in order.
// gm: the game day's sheet (the whole game on one page), the station list,
// then every station's answer key. labels: a label for
// each locked box. day: the whole game on one sheet for the game day.
// all: everything in the order it's used — the game day's sheet, the box
// labels, the station list, the players' cards, then the answers.
import { computed, provide, shallowReactive } from "vue";
import "./messages.js";
import PrintSheet from "../components/PrintSheet.vue";
import StationFrame from "./StationFrame.vue";
import BoxLabels from "./BoxLabels.vue";
import PackPreview from "./PackPreview.vue";
import DaySheet from "./DaySheet.vue";
import { lang, t } from "../i18n.js";
import { mm, PT_TO_MM, sheetGeometry, usePageSize } from "../print/paper.js";
import { challengeOf, findEvent, gameTheme, stationKey } from "./events.js";
import { keysIn, stationLabels, warmUps } from "../play/gamelink.js";
import { onPhone, printsPuzzle } from "./mixed.js";
import { ruleCardKey } from "./codeRule.js";
import "./flowMessages.js";

const props = defineProps({
  eventId: { type: String, required: true },
  kind: { type: String, required: true }, // players | gm | labels | day | all
});
const event = computed(() => findEvent(props.eventId));
// n: the place in the list (the pack's keys); label: what the station is called (2, 2א).
const labelsOf = (ev) => stationLabels(ev?.stations?.length || 0, warmUps(ev?.stations || []), ({ en: "en", es: "es" })[ev?.page?.lang] || "he");
const stations = computed(() => {
  const labels = labelsOf(event.value);
  return (event.value?.stations || [])
    .map((st, i) => ({ st, n: i + 1, label: labels[i], challenge: challengeOf(st) }))
    .filter((x) => x.challenge?.component);
});
// The players' pages: not those of a station played on the phone's screen
// (unless the organisers print them as a spare).
const puzzles = computed(() => stations.value.filter((x) => printsPuzzle(event.value, x.st)));
// Each station's rule card's settings, where the lock-code challenge reads them.
const lockCode = challengeOf({ type: "lock-code" });
const rules = computed(() => Object.fromEntries(stations.value.map((x) => [x.st.id, ruleCardKey(event.value, x.st)]).filter(([, k]) => k)));
// And for the organisers: how the answer becomes the code (card or not).
const ruleKeys = computed(() => Object.fromEntries(stations.value.map((x) => [x.st.id, ruleCardKey(event.value, x.st, localStorage, { key: true })]).filter(([, k]) => k)));
const phoneLeftOut = computed(() => stations.value.filter((x) => !printsPuzzle(event.value, x.st)));
// Stations whose puzzle is in its colours: they need a colour printer.
const colourOnly = computed(() => (["players", "gm", "all"].includes(props.kind) ? (props.kind === "gm" ? stations : puzzles).value.filter((x) => x.challenge.colour) : []));
const listGeo = sheetGeometry("A4");
usePageSize(() => "A4", () => props.kind === "day");
const TITLES = { players: "ev.playersTitle", gm: "ev.gmTitle", labels: "ev.labelsTitle", day: "ev.dayTitle", all: "ev.allTitle" };
// The organisers' pack opens with the game day's sheet too.
const has = (part) => props.kind === part || props.kind === "all" || (part === "day" && props.kind === "gm");
const dir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const titleMm = listGeo.titlePt * PT_TO_MM * 1.9;
const printNow = () => window.print();
// One of several teams' games: every card carries the team's colour and mark.
provide("teamMark", event.value?.team || null);
provide("cardTheme", event.value ? gameTheme(event.value) : null);
// The players' cards are numbered through the whole game, with its name.
provide("gameCards", !has("players") ? null : {
  role: "puzzle",
  get name() {
    return event.value?.page?.title?.trim() || event.value?.name || "";
  },
  sheets: shallowReactive([]),
  cardWord: (k, n) => t("ev.tagCard", { k, n }),
});
// Where each printed page goes: the station's own list, one line a page, or
// (when the organisers asked for it) its "where" on every page.
function placesOf(st) {
  const lines = String(st.cardPlaces || "").split("\n").map((x) => x.trim()).filter(Boolean);
  if (lines.length) return lines;
  return event.value.placeNotes && st.location?.trim() ? [st.location.trim()] : [];
}
</script>

<template>
  <p v-if="!event" class="missing">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
  <main v-else class="bundle" :data-impose-apart="kind === 'all' ? '' : null">
    <div class="bar">
      <a :href="`#/event/${event.id}`">{{ lang === "he" ? "→" : "←" }} {{ t("ev.back", { name: event.name }) }}</a>
      <h1 class="title">{{ t(TITLES[kind], { name: event.name }) }}</h1>
      <span class="wait">
        {{ t("ev.printWait") }}
        <b v-if="phoneLeftOut.length && has('players')" class="phone-out">📱 {{ t("mix.leftOut", { list: phoneLeftOut.map((x) => x.label).join(", "), n: phoneLeftOut.length }) }}</b>
        <b v-if="colourOnly.length" class="colour">🎨 {{ t("ev.needsColour", { list: colourOnly.map((x) => `${x.label} (${x.challenge.name[lang]})`).join(", ") }) }}</b>
      </span>
      <button class="primary" @click="printNow">🖨 {{ t("ev.printNow") }}</button>
    </div>

    <PackPreview />

    <div v-if="has('day')" data-pack="day"><DaySheet :event="event" /></div>
    <div v-if="has('labels')" data-pack="labels"><BoxLabels :event="event" /></div>

    <!-- Game master: the station list first -->
    <div v-if="has('gm')" class="pages list-page" data-pack="list">
      <PrintSheet :geo="listGeo" :dir="dir" :title="t('ev.sheet.list', { name: event.name })" role="key">
        <table class="station-list" :style="{ top: mm(titleMm + listGeo.mark + 4), left: mm(listGeo.mark), right: mm(listGeo.mark) }">
          <thead>
            <tr>
              <th>{{ t("ev.sheet.no") }}</th>
              <th>{{ t("ev.sheet.challenge") }}</th>
              <th>{{ t("ev.sheet.title") }}</th>
              <th>{{ t("ev.sheet.location") }}</th>
              <th>{{ t("ev.sheet.opens") }}</th>
              <th>{{ t("ev.sheet.placed") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in stations" :key="x.st.id">
              <td class="no">{{ x.label }}</td>
              <td>{{ x.challenge.name[lang] }}</td>
              <td>{{ x.st.title }}</td>
              <td>{{ x.st.location }}</td>
              <td>
                {{ x.st.opens }}
                <div v-if="keysIn(event.stations, x.st).length">{{ t("lock.keysHere", { list: keysIn(event.stations, x.st).join(", ") }) }}</div>
              </td>
              <td class="box">{{ onPhone(event, x.st) ? "📱" : "☐" }}</td>
            </tr>
          </tbody>
        </table>
      </PrintSheet>
    </div>

    <template v-if="has('players')">
      <template v-for="x in stations" :key="`p-${x.st.id}`">
        <StationFrame
          v-if="printsPuzzle(event, x.st)"
          :data-pack="`p${x.n}`"
          :number="x.label"
          :warmup="!!x.st.warmup"
          :component="x.challenge.component"
          :settings-key="stationKey(event.id, x.st.id)"
          :tag="event.stationTags !== false"
          role="puzzle"
          :places="placesOf(x.st)"
          :night="!!x.st.night"
        />
        <!-- The rule from its answer to its lock's code (codeRule.js). -->
        <StationFrame
          v-if="rules[x.st.id]"
          :data-pack="`r${x.n}`"
          :number="x.label"
          :warmup="!!x.st.warmup"
          :component="lockCode.component"
          :settings-key="rules[x.st.id]"
          :tag="event.stationTags !== false"
          role="puzzle"
          :places="placesOf(x.st)"
          :night="!!x.st.night"
        />
      </template>
    </template>
    <template v-if="has('gm')">
      <template v-for="x in stations" :key="`k-${x.st.id}`">
        <StationFrame
          :data-pack="`k${x.n}`"
          :number="x.label"
          :warmup="!!x.st.warmup"
          :component="x.challenge.component"
          :settings-key="stationKey(event.id, x.st.id)"
          :tag="true"
          role="key"
          :places="placesOf(x.st)"
        />
        <!-- How its answer becomes its lock's code (codeRule.js). -->
        <StationFrame
          v-if="ruleKeys[x.st.id]"
          :data-pack="`rk${x.n}`"
          :number="x.label"
          :warmup="!!x.st.warmup"
          :component="lockCode.component"
          :settings-key="ruleKeys[x.st.id]"
          :tag="true"
          role="key"
          :places="placesOf(x.st)"
        />
      </template>
    </template>
  </main>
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
.title {
  font-size: var(--fs-md);
  font-weight: 700;
}
.wait {
  color: var(--muted);
  flex: 1;
}
.wait .phone-out {
  display: block;
  color: var(--ink, #222);
}
.wait .colour {
  display: block;
  color: #8a5a00;
}
.list-page {
  padding-bottom: 0;
}
.station-list {
  position: absolute;
  border-collapse: collapse;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 11pt;
}
.station-list th,
.station-list td {
  border: 0.3mm solid #999;
  padding: 2mm 2.5mm;
  text-align: start;
  vertical-align: top;
}
.station-list th {
  background: #eee;
}
.station-list .no,
.station-list .box {
  text-align: center;
  width: 8mm;
}
.missing {
  padding: 40px;
}
@media (max-width: 700px) {
  .bar {
    flex-wrap: wrap;
    gap: 8px 12px;
    padding: 8px 12px;
  }
  .bar .title {
    display: none;
  }
  .wait {
    order: 3;
    flex-basis: 100%;
    font-size: 12px;
  }
}
@media print {
  .bar {
    display: none;
  }
}
</style>
