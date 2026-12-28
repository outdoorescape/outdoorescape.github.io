<script setup>
// The pages around a game. certificate: "you found the treasure!", one for
// each team of a group (or one for the game). story: the card that tells the
// game's story in pictures, handed out with the first puzzle.
import { computed, provide } from "vue";
import "./messages.js";
import PrintSheet from "../components/PrintSheet.vue";
import { lang, t, tIn } from "../i18n.js";
import { mm, PT_TO_MM, sheetGeometry, usePageSize } from "../print/paper.js";
import { events, findEvent, gameTheme } from "./events.js";
import { teamGroup } from "./teams.js";
import { storyIn } from "./stories.js";

const props = defineProps({
  eventId: { type: String, required: true },
  kind: { type: String, required: true }, // certificate | story
});
const event = computed(() => findEvent(props.eventId));
provide("cardTheme", event.value ? gameTheme(event.value) : null);
const L = computed(() => ({ en: "en", es: "es" })[event.value?.page?.lang || lang.value] || "he");
// The pages speak the game's language, whatever the studio's.
const T = (key, p = {}) => tIn(L.value, key, p);
const dir = computed(() => (L.value === "he" ? "rtl" : "ltr"));
const landscape = computed(() => props.kind === "certificate");
usePageSize(() => "A4", () => landscape.value);
const geo = computed(() => sheetGeometry("A4", landscape.value));
const name = computed(() => (event.value?.page?.title || event.value?.name || "").split(" · ")[0]);
// A certificate for each team of the group, or one for the game.
const teams = computed(() => {
  const ev = event.value;
  if (!ev) return [];
  if (!ev.team) return [null];
  return teamGroup(events, ev.team.group).map((g) => g.team);
});
const story = computed(() => storyIn(event.value?.story, L.value));
const titleMm = computed(() => geo.value.titlePt * PT_TO_MM * 1.9);
const today = new Date().toLocaleDateString(undefined, { day: "numeric", month: "numeric", year: "numeric" });
const printNow = () => window.print();
</script>

<template>
  <p v-if="!event" class="missing">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
  <div v-else class="bundle">
    <div class="bar">
      <a :href="`#/event/${event.id}`">{{ lang === "he" ? "→" : "←" }} {{ t("ev.back", { name: event.name }) }}</a>
      <strong>{{ kind === "certificate" ? t("ev.certificate") : t("ev.storyCard") }}</strong>
      <span class="wait">{{ kind === "certificate" ? t("ev.certificateHint") : t("ev.storyCardHint") }}</span>
      <button class="primary" :disabled="kind === 'story' && !story" @click="printNow">🖨 {{ t("ev.printNow") }}</button>
    </div>

    <div v-if="kind === 'certificate'" class="pages">
      <PrintSheet v-for="(team, k) in teams" :key="k" :geo="geo" :dir="dir" title="" role="key">
        <div class="cert" :style="{ inset: 0, '--team': team?.colour || '#b8860b' }">
          <div class="frame">
            <div class="trophy">🏆</div>
            <h1>{{ T("ev.certTitle") }}</h1>
            <p class="for">{{ T("ev.certFor") }}</p>
            <p v-if="team" class="team"><span class="mark">{{ team.mark }}</span> {{ team.name }}</p>
            <div class="names"><span v-for="n in team ? 2 : 3" :key="n" class="line" /></div>
            <p class="why">{{ T("ev.certWhy", { name }) }}</p>
            <div class="foot">
              <span><span class="line short" /><br />{{ T("ev.certDate") }} <bdi>{{ today }}</bdi></span>
              <span class="stars">⭐ 🎉 ⭐</span>
              <span><span class="line short" /><br />{{ T("ev.certSigned") }}</span>
            </div>
          </div>
        </div>
      </PrintSheet>
    </div>

    <div v-else class="pages">
      <p v-if="!story" class="missing">{{ t("ev.storyNone") }}</p>
      <PrintSheet v-else :geo="geo" :dir="dir" :title="`${story.icon} ${story.title}`">
        <div class="story" :style="{ top: mm(titleMm + geo.mark + 3), left: mm(geo.mark), right: mm(geo.mark), bottom: mm(geo.mark) }">
          <div v-for="(p, k) in story.panels" :key="k" class="frame-pic">
            <span class="num">{{ k + 1 }}</span>
            <span class="pic">{{ p[0] }}</span>
            <p>{{ p[1] }}</p>
          </div>
          <p class="go">👉 {{ T("ev.storyGo") }}</p>
        </div>
      </PrintSheet>
    </div>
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
.missing {
  padding: 40px;
}
.cert {
  position: absolute;
  display: flex;
  font-family: "Heebo", Arial, sans-serif;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.frame {
  flex: 1;
  margin: 2mm;
  border: 2.5mm double var(--team);
  border-radius: 6mm;
  outline: 0.6mm solid var(--team);
  outline-offset: -6mm;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 8mm 20mm;
}
.trophy {
  font-size: 34mm;
  line-height: 1;
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
}
h1 {
  margin: 3mm 0 2mm;
  font-size: 34pt;
  font-weight: 800;
  color: var(--team);
}
.for {
  margin: 0;
  font-size: 15pt;
  color: #444;
}
.team {
  margin: 2mm 0 0;
  font-size: 24pt;
  font-weight: 800;
  color: var(--team);
}
.names {
  width: 70%;
  display: flex;
  flex-direction: column;
  gap: 9mm;
  margin: 8mm 0 5mm;
}
.line {
  display: inline-block;
  width: 100%;
  border-bottom: 0.4mm solid #333;
}
.line.short {
  width: 50mm;
  height: 8mm;
}
.why {
  margin: 0;
  font-size: 16pt;
}
.foot {
  margin-top: 8mm;
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  font-size: 11pt;
  color: #444;
}
.stars {
  font-size: 18pt;
}
.story {
  position: absolute;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 5mm;
  font-family: "Heebo", Arial, sans-serif;
}
.frame-pic {
  position: relative;
  border: 0.6mm solid #333;
  border-radius: 5mm;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4mm;
  text-align: center;
  overflow: hidden;
}
.num {
  position: absolute;
  top: 2.5mm;
  inset-inline-start: 3mm;
  width: 8mm;
  height: 8mm;
  border-radius: 50%;
  background: #333;
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 12pt;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.pic {
  font-size: 36mm;
  line-height: 1.1;
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
}
.frame-pic p {
  margin: 3mm 0 0;
  font-size: 17pt;
  font-weight: 600;
}
.go {
  grid-column: 1 / -1;
  margin: 0;
  text-align: center;
  font-size: 18pt;
  font-weight: 800;
}
@media print {
  .bar {
    display: none;
  }
}
</style>
