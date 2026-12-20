<script setup>
// Editing one station: its challenge's tool, reading and saving the
// station's own settings.
import { computed } from "vue";
import "./messages.js";
import { lang, t } from "../i18n.js";
import { challengeOf, findEvent, stationKey } from "./events.js";

const props = defineProps({
  eventId: { type: String, required: true },
  stationId: { type: String, required: true },
});
const event = computed(() => findEvent(props.eventId));
const index = computed(() => event.value?.stations.findIndex((s) => s.id === props.stationId) ?? -1);
const station = computed(() => (index.value >= 0 ? event.value.stations[index.value] : null));
const challenge = computed(() => (station.value ? challengeOf(station.value) : null));
</script>

<template>
  <p v-if="!station || !challenge?.component" class="missing">
    {{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a>
  </p>
  <template v-else>
    <div class="station-bar">
      <a :href="`#/event/${event.id}`">← {{ t("ev.back", { name: event.name }) }}</a>
      <span class="what">
        <b>{{ t("ev.station", { n: index + 1 }) }}</b>
        <template v-if="station.title"> · {{ station.title }}</template>
        · {{ challenge.icon }} {{ challenge.name[lang] }}
      </span>
    </div>
    <!-- The key makes a fresh tool for each station, so settings never mix. -->
    <component :is="challenge.component" :key="station.id" :settings-key="stationKey(event.id, station.id)" />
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
.missing {
  padding: 40px;
}
@media print {
  .station-bar {
    display: none;
  }
}
</style>
