<script setup>
// A playtest's summary, opened from the link the phone sent: shown with the
// game's own station names, and kept with the game when the organiser asks.
import { computed, ref } from "vue";
import "./playtestMessages.js";
import { lang, t } from "../i18n.js";
import { events } from "./events.js";
import { eventLabels } from "../play/route.js";
import { clock, decodeReport } from "../play/report.js";

const props = defineProps({ data: { type: String, required: true } });
const report = computed(() => decodeReport(props.data));
// The game's id is the phone game's (a try-out from the studio plays as "try-" and that id).
const matches = computed(() => {
  const g = report.value?.g.replace(/^try-/, "");
  return g ? events.filter((e) => e.play?.id === g) : [];
});
const event = computed(() => matches.value[0] || null);
const who = ref("");
const kept = computed(() => !!event.value?.playtests?.some((p) => p.at === report.value.at));
const when = computed(() =>
  report.value?.at ? new Date(report.value.at).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB", { dateStyle: "medium", timeStyle: "short" }) : "",
);
const names = computed(() => eventLabels(event.value, lang.value));
const labelOf = (i) => names.value[i] ?? i + 1;
const nameOf = (i) => event.value?.stations[i]?.title || t("pt.station") + ` ${labelOf(i)}`;

function keep() {
  const ev = event.value;
  if (!ev || kept.value) return;
  ev.playtests = [...(ev.playtests || []), { ...report.value, who: who.value.trim().slice(0, 80) }];
  location.hash = `#/event/${ev.id}`;
}
</script>

<template>
  <main class="playtest">
    <h1>⏱️ {{ t("pt.importTitle") }}</h1>
    <p v-if="!report" class="bad">{{ t("pt.bad") }}</p>
    <template v-else>
      <p class="meta">
        {{ t("pt.forGame", { name: event?.name || report.t }) }}<template v-if="when"> · {{ t("pt.playedAt", { when }) }}</template>
      </p>
      <p v-if="report.total != null" class="total">{{ t("pt.total") }}: {{ clock(report.total) }}</p>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>{{ t("pt.station") }}</th>
            <th>{{ t("pt.time") }}</th>
            <th>{{ t("pt.hints") }}</th>
            <th>{{ t("pt.wrong") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in report.s" :key="i">
            <td>{{ labelOf(i) }}</td>
            <td>{{ nameOf(i) }}</td>
            <td class="num">{{ clock(r[0]) }}</td>
            <td class="num">{{ r[1] || "" }}</td>
            <td class="num">{{ r[2] || "" }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!event" class="bad">{{ t("pt.noGame") }}</p>
      <template v-else-if="kept">
        <p class="ok">✓ {{ t("pt.already") }}</p>
        <a class="button" :href="`#/event/${event.id}`">{{ t("pt.open") }}</a>
      </template>
      <form v-else class="keep" @submit.prevent="keep">
        <label>
          <span>{{ t("pt.who") }}</span>
          <input type="text" dir="auto" v-model="who" :placeholder="t('pt.whoPh')" maxlength="80" />
        </label>
        <button class="primary">{{ t("pt.save") }}</button>
      </form>
    </template>
  </main>
</template>

<style scoped>
.playtest {
  max-width: 640px;
  margin: 0 auto;
  padding: 28px 20px 60px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
h1 {
  font-size: 24px;
  margin: 0;
}
.meta {
  color: var(--muted);
  margin: 0;
}
.total {
  font-weight: 800;
  font-size: 18px;
  margin: 0;
}
table {
  border-collapse: collapse;
  width: 100%;
  background: var(--panel);
  border-radius: var(--radius-card);
  overflow: hidden;
}
th,
td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
  text-align: start;
}
.num {
  font-variant-numeric: tabular-nums;
}
.bad {
  color: #a33;
}
.ok {
  color: var(--ok);
  font-weight: 700;
}
.keep {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  flex-wrap: wrap;
}
.keep label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 220px;
  margin: 0;
}
.keep label span {
  font-size: 13px;
  font-weight: 600;
}
</style>
