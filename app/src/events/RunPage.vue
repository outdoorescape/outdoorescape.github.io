<script setup>
// Watching a run (#/event/<id>/live/<run>). A live game: every team, its
// station and since when, times, and the controls: open a station for
// everyone, a message to all, pause and end; the results at the end. A
// long-lived game: how many started and finished, each station's solves (and
// one people stopped solving), the fastest, problem reports and the end date.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import "./liveMessages.js";
import { lang, t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { findEvent } from "./events.js";
import { eventLabels } from "../play/route.js";
import { changeRun, getRun, isRehearsal, standings, stuckStations } from "../account/runs.js";
import { clockText } from "../play/live.js";
import RunActivity from "./RunActivity.vue";

const props = defineProps({ eventId: { type: String, required: true }, runId: { type: String, required: true } });

const event = computed(() => findEvent(props.eventId));
const data = ref(null); // { run, teams, stations, reports }
const error = ref("");
const now = ref(Date.now());
const message = ref("");
const busy = ref(false);
let timer = null;

function fail(e) {
  const key = `live.err.${e.code}`;
  error.value = t(key) === key ? t("live.err") : t(key);
}
async function load() {
  clearTimeout(timer);
  if (document.visibilityState !== "hidden") {
    try {
      data.value = await getRun(props.runId);
      error.value = "";
    } catch (e) {
      fail(e);
    }
  }
  now.value = Date.now();
  if (data.value?.run.state !== "over") timer = setTimeout(load, 5000);
}
const wake = () => document.visibilityState === "visible" && load();
onMounted(() => {
  load();
  document.addEventListener("visibilitychange", wake);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  document.removeEventListener("visibilitychange", wake);
});

async function act(change, done) {
  busy.value = true;
  try {
    data.value = await changeRun(props.runId, change);
    if (done) toast(done);
    load();
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
const send = () => message.value.trim() && act({ message: message.value.trim() }, t("run.sent")).then(() => (message.value = ""));
const end = () => confirm(t("run.endAsk")) && act({ state: "over" });

const run = computed(() => data.value?.run);
const n = computed(() => run.value?.stations || 0);
const live = computed(() => run.value?.kind === "live");
// An admin looking at someone else's game (not on this computer): only looks.
const canAct = computed(() => !!event.value);
const minute = computed(() => Math.floor(now.value / 60_000));
const rehearsal = computed(() => isRehearsal(run.value));
const names = computed(() => eventLabels(event.value, lang.value));
const labelOf = (i) => names.value[i] ?? i + 1;
const nameOf = (i) => event.value?.stations[i]?.title || t("run.station") + ` ${labelOf(i)}`;
const board = computed(() => (data.value ? standings(data.value.teams, n.value, now.value) : []));
const finished = computed(() => board.value.filter((x) => x.status.done).sort((a, b) => a.status.total - b.status.total));
const stuck = computed(() => (data.value ? stuckStations(data.value.stations) : []));

const fmt = (ms) => new Date(ms).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB", { dateStyle: "medium", timeStyle: "short" });
function ago(ms) {
  if (!ms) return t("run.never");
  const s = Math.max(0, (now.value - ms) / 1000);
  if (s < 45) return t("run.now");
  const tx = s < 3600 ? `${Math.round(s / 60)} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`;
  return t("run.ago", { t: tx });
}
const stationTime = (team, i) => {
  const p = team.progress[i];
  return p?.o && p?.s ? clockText(p.s - p.o) : "—";
};

// A long-lived game's end date.
const endsDay = ref("");
const showEnds = computed(() => (run.value?.ends ? new Date(run.value.ends).toISOString().slice(0, 10) : ""));
const saveEnds = () => endsDay.value && act({ ends: new Date(`${endsDay.value}T23:59:59`).getTime() });
</script>

<template>
  <main class="run-page">
    <a v-if="event" class="back" :href="`#/event/${eventId}`">← {{ t("run.back") }}</a>
    <a v-else class="back" href="#/admin">← {{ t("act.backAdmin") }}</a>
    <p v-if="error" class="bad" role="alert">{{ error }}</p>

    <template v-if="run">
      <header class="head">
        <div>
          <p class="kind">{{ rehearsal ? "🧪" : live ? "🏁" : "🌳" }} {{ rehearsal ? t("run.kind.rehearsal") : t(`run.kind.${run.kind}`) }} · <span :class="['state', run.state]">{{ t(`live.state.${run.state}`) }}</span></p>
          <h1 dir="auto">{{ run.title || event?.name }}</h1>
          <p class="muted">
            {{ t("run.since", { when: fmt(run.created) }) }}<template v-if="run.ends"> · {{ t("run.until", { when: fmt(run.ends) }) }}</template>
          </p>
        </div>
        <div v-if="run.state !== 'over' && canAct" class="controls">
          <button v-if="run.state === 'on'" :disabled="busy" @click="act({ state: 'paused' })">{{ t("run.pause") }}</button>
          <button v-else :disabled="busy" @click="act({ state: 'on' })">{{ t("run.resume") }}</button>
          <button class="danger" :disabled="busy" @click="end">{{ t("run.end") }}</button>
        </div>
      </header>
      <p v-if="run.state !== 'over'" class="hint">{{ t(rehearsal ? "run.joinRehearsal" : "run.join") }}</p>

      <!-- The organisers' controls, during a live game. -->
      <section v-if="live && run.state !== 'over' && canAct" class="card">
        <h2>{{ t("run.message") }}</h2>
        <form class="row" @submit.prevent="send">
          <input v-model="message" type="text" dir="auto" maxlength="280" :placeholder="t('run.messagePh')" />
          <button class="primary" :disabled="busy || !message.trim()">{{ t("run.send") }}</button>
        </form>
        <p v-if="run.message" class="muted">{{ t("run.lastMessage", { text: run.message }) }}</p>

        <h2>{{ t("run.openFor") }}</h2>
        <div v-if="run.codes.length" class="row wrap">
          <button v-for="i in run.codes" :key="i" :disabled="busy || run.opened.includes(i)" @click="act({ open: i })">
            {{ run.opened.includes(i) ? t("run.opened", { n: labelOf(i) }) : t("run.openStation", { n: labelOf(i) }) }} · <span dir="auto">{{ nameOf(i) }}</span>
          </button>
        </div>
        <p v-else class="muted">{{ t("run.noCodes") }}</p>
      </section>

      <!-- Teams, live: where each is now. -->
      <section v-if="live" class="card">
        <h2>{{ t("run.teams") }} ({{ data.teams.length }})</h2>
        <p v-if="!data.teams.length" class="muted">{{ t("run.noTeams") }}</p>
        <table v-else>
          <thead>
            <tr><th>{{ t("run.team") }}</th><th>{{ t("run.station") }}</th><th>{{ t("run.onFor") }}</th><th>{{ t("run.solved") }}</th><th>{{ t("run.time") }}</th><th>{{ t("run.seen") }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="team in board" :key="team.id" :class="{ done: team.status.done }">
              <td dir="auto"><strong>{{ team.name }}</strong></td>
              <td>
                <template v-if="team.status.done">{{ t("run.done") }}</template>
                <template v-else>{{ team.status.at + 1 }} · <span dir="auto">{{ nameOf(team.status.at) }}</span></template>
              </td>
              <td dir="ltr">{{ team.status.since ? clockText(now - team.status.since) : "—" }}</td>
              <td>{{ team.status.solved }}/{{ n }}</td>
              <td dir="ltr">{{ clockText(team.status.total) }}</td>
              <td class="muted">{{ ago(team.seen) }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- A long-lived game: who played, and how far (first, it's what's asked). -->
      <RunActivity v-if="!live" :run-id="runId" :name-of="nameOf" :label-of="labelOf" :stamp="minute" />

      <!-- Results: who finished, fastest first, with each station's time. -->
      <section v-if="finished.length" class="card">
        <h2>{{ live ? t("run.results") : t("run.fastest") }}</h2>
        <div class="scroll">
          <table>
            <thead>
              <tr><th>#</th><th>{{ t("run.team") }}</th><th>{{ t("run.time") }}</th><th v-for="i in n" :key="i" :title="nameOf(i - 1)">{{ i }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(team, k) in finished.slice(0, live ? 999 : 20)" :key="team.id">
                <td>{{ k + 1 }}</td>
                <td dir="auto"><strong>{{ team.name }}</strong></td>
                <td dir="ltr"><strong>{{ clockText(team.status.total) }}</strong></td>
                <td v-for="i in n" :key="i" dir="ltr" class="muted">{{ stationTime(team, i - 1) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- A long-lived game: how it's doing, and whether a station broke. -->
      <template v-if="!live">
        <section v-if="run.state !== 'over' && canAct" class="stats">
          <div>
            <span>{{ t("run.endsOn") }}</span>
            <form class="row" @submit.prevent="saveEnds">
              <input v-model="endsDay" type="date" :placeholder="showEnds" :min="new Date().toISOString().slice(0, 10)" />
              <button :disabled="busy || !endsDay">{{ t("run.saveEnds") }}</button>
            </form>
            <span class="muted">{{ showEnds }}</span>
          </div>
        </section>
        <section class="card">
          <h2>{{ t("run.stations") }}</h2>
          <table>
            <thead>
              <tr><th>#</th><th>{{ t("run.station") }}</th><th>{{ t("run.openedCount") }}</th><th>{{ t("run.solvedCount") }}</th><th>{{ t("run.lastSolved") }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(s, i) in data.stations" :key="i" :class="{ stuck: stuck[i] }">
                <td>{{ labelOf(i) }}</td>
                <td dir="auto">{{ nameOf(i) }}<p v-if="stuck[i]" class="warn">{{ t("run.stuck") }}</p></td>
                <td>{{ s.opened }}</td>
                <td>{{ s.solved }}</td>
                <td class="muted">{{ ago(s.last) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section class="card">
          <h2>{{ t("run.reports") }}</h2>
          <p v-if="!data.reports.length" class="muted">{{ t("run.noReports") }}</p>
          <ul v-else class="reports">
            <li v-for="r in data.reports" :key="r.id" :class="{ handled: r.handled }">
              <p><strong>{{ t("run.station") }} {{ r.station + 1 }}</strong> · <span dir="auto">{{ r.team || "" }}</span> · <span class="muted">{{ ago(r.created) }}</span></p>
              <p dir="auto">{{ r.text }}</p>
              <button v-if="!r.handled && canAct" class="small" :disabled="busy" @click="act({ handled: r.id })">{{ t("run.markHandled") }}</button>
              <span v-else class="muted">{{ t("run.handled") }}</span>
            </li>
          </ul>
        </section>
      </template>
    </template>
  </main>
</template>

<style scoped>
.run-page {
  max-width: 1000px;
  margin: 0 auto;
  padding: 22px 20px 60px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.back {
  color: var(--muted);
}
.head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
}
h1 {
  margin: 2px 0;
}
h2 {
  margin: 0 0 8px;
  font-size: 1.05rem;
}
.card h2 + * + h2,
.card .muted + h2 {
  margin-top: 14px;
}
.kind {
  margin: 0;
  font-weight: 600;
  color: var(--muted);
}
.state {
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--muted) 15%, transparent);
}
.state.on {
  background: color-mix(in srgb, #16a34a 18%, transparent);
  color: inherit;
}
.state.paused {
  background: color-mix(in srgb, #f59e0b 22%, transparent);
}
.controls {
  display: flex;
  gap: 8px;
}
.danger {
  border-color: var(--err);
  color: var(--err);
}
.card {
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
}
.row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.row.wrap {
  flex-wrap: wrap;
}
.row input[type="text"] {
  flex: 1;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
th,
td {
  text-align: start;
  padding: 7px 6px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
}
th {
  font-size: 12px;
  color: var(--muted);
}
tr.done td {
  background: color-mix(in srgb, #16a34a 6%, transparent);
}
tr.stuck td {
  background: color-mix(in srgb, #f59e0b 10%, transparent);
}
.warn {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--warn);
}
.scroll {
  overflow-x: auto;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
}
.stats > div {
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.stats span {
  font-size: 13px;
  color: var(--muted);
}
.stats strong {
  font-size: 1.4rem;
}
.reports {
  list-style: none;
  margin: 0;
  padding: 0;
}
.reports li {
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
}
.reports li.handled {
  opacity: 0.6;
}
.reports p {
  margin: 0 0 4px;
}
.muted {
  color: var(--muted);
  font-size: 13px;
}
.hint {
  margin: 0;
}
.bad {
  color: var(--err);
}
</style>
