<script setup>
// Editing one station: its challenge's tool, reading and saving the
// station's own settings.
import { computed, onBeforeUnmount, provide } from "vue";
import "./messages.js";
import "./flowMessages.js";
import { lang, t } from "../i18n.js";
import { challengeOf, findEvent, gameTheme, stationKey, touch } from "./events.js";
import { eventLabels } from "../play/route.js";
import PagesBar from "../components/PagesBar.vue";

const props = defineProps({
  eventId: { type: String, required: true },
  stationId: { type: String, required: true },
});
const event = computed(() => findEvent(props.eventId));
// The tool's pages in the game's colours, as they will print.
provide("cardTheme", event.value ? gameTheme(event.value) : null);
// The station's challenge, for its "play it here" (components/PhoneOption.vue).
provide("toolType", computed(() => challenge.value?.id || ""));
provide("toolKey", computed(() => (event.value && station.value ? stationKey(event.value.id, station.value.id) : "")));
const index = computed(() => event.value?.stations.findIndex((s) => s.id === props.stationId) ?? -1);
const station = computed(() => (index.value >= 0 ? event.value.stations[index.value] : null));
const challenge = computed(() => (station.value ? challengeOf(station.value) : null));
const prev = computed(() => (index.value > 0 ? event.value.stations[index.value - 1] : null));
const next = computed(() => (index.value >= 0 ? event.value.stations[index.value + 1] || null : null));
// The tool saves its own settings; mark the event as edited when leaving,
// if they (or the station's picture) really changed.
const saved = () => {
  const key = station.value ? stationKey(props.eventId, station.value.id) : "";
  return key ? `${localStorage.getItem(key)}|${(localStorage.getItem(`${key}.image`) || "").length}` : "";
};
const before = saved();
onBeforeUnmount(() => {
  if (saved() !== before) touch(event.value);
});
</script>

<template>
  <p v-if="!event" class="missing">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
  <p v-else-if="!station || !challenge?.component" class="missing">
    {{ t(station ? "flow.unknownTool" : "flow.noStation") }}
    <a :href="`#/event/${event.id}`">{{ t("ev.back", { name: event.name }) }}</a>
  </p>
  <template v-else>
    <div class="station-bar">
      <a :href="`#/event/${event.id}`">{{ lang === "he" ? "→" : "←" }} {{ t("ev.back", { name: event.name }) }}</a>
      <span class="what">
        <b>{{ t("ev.station", { n: eventLabels(event, lang)[index] }) }}</b>
        <template v-if="station.title"> · {{ station.title }}</template>
        · {{ challenge.icon }} {{ challenge.name[lang] }}
      </span>
      <span class="steps">
        <a v-if="prev" :href="`#/event/${event.id}/station/${prev.id}`">{{ t("flow.prev") }}</a>
        <a v-if="next" :href="`#/event/${event.id}/station/${next.id}`">{{ t("flow.next") }}</a>
      </span>
    </div>
    <!-- The key makes a fresh tool for each station, so settings never mix. -->
    <component :is="challenge.component" :key="station.id" :settings-key="stationKey(event.id, station.id)" />
    <!-- The pages' zoom, as on a challenge's own page: on a phone they fit its width. -->
    <PagesBar />
  </template>
</template>

<style scoped>
.station-bar {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 8px 18px;
  background: var(--tint);
  border-bottom: 1px solid var(--border);
  font-size: 14px;
}
.station-bar a {
  color: var(--rock);
  font-weight: 600;
  text-decoration: none;
}
.what {
  color: var(--muted);
}
.steps {
  margin-inline-start: auto;
  display: flex;
  gap: 16px;
}
.missing {
  padding: 40px;
}
@media print {
  .station-bar {
    display: none;
  }
}
</style>
