<script setup>
// On the event's phone tab: start a live game, or leave the game up for
// anyone passing by, and the runs so far. Needs an account (the server keeps
// the runs) and the event saved in it.
import { computed, ref, watch } from "vue";
import "./liveMessages.js";
import { lang, t } from "../i18n.js";
import { account } from "../account/account.js";
import { accountsOn } from "../account/config.js";
import { isRehearsal, listRuns, REHEARSAL_HOURS, startRun } from "../account/runs.js";
import { tryGameId } from "../play/trymode.js";
import { saveEvent } from "../account/sync.js";
import { eventLabels, releaseOf } from "../play/gamelink.js";

const props = defineProps({ event: { type: Object, required: true } });
const emit = defineEmits(["try"]);

const inAccount = computed(() => !!account.user && !!props.event.server?.version);
const kind = ref("live");
const title = ref("");
const inMonth = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
const until = ref(inMonth);
const runs = ref([]);
const busy = ref(false);
const error = ref("");

function fail(e) {
  const key = `live.err.${e.code}`;
  error.value = t(key) === key ? t("live.err") : t(key);
}
async function load() {
  error.value = "";
  if (!inAccount.value) return (runs.value = []);
  try {
    runs.value = await listRuns(props.event.id);
  } catch (e) {
    fail(e);
  }
}
watch([() => props.event.id, inAccount], load, { immediate: true });

async function keep() {
  busy.value = true;
  error.value = "";
  try {
    if (!(await saveEvent(props.event))) error.value = t("live.err");
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}

// Stations the organisers open (by a code or a QR card): in a game left up
// with nobody there, players would wait at them for ever.
const opensByHand = computed(() => props.event.stations.map((st, i) => (releaseOf(st) ? eventLabels(props.event, lang.value)[i] : "")).filter(Boolean));

// A new run ends the one before of the same game: a rehearsal (of the
// try-out) and a real run (of the published game) leave each other alone.
const going = computed(() => runs.value.some((r) => r.state !== "over" && isRehearsal(r) === (kind.value === "rehearsal")));
const rehearsing = ref(false); // a rehearsal just started: what to do next
async function start() {
  busy.value = true;
  error.value = "";
  // A rehearsal's control page opens beside this one (the organiser's
  // phone), while the try-out, from this page, plays the team.
  const win = kind.value === "rehearsal" ? window.open("about:blank", "_blank") : null;
  try {
    let got;
    if (kind.value === "rehearsal") {
      const ev = props.event;
      ev.play ||= {};
      ev.play.id ||= Math.random().toString(36).slice(2, 10);
      const ends = Date.now() + REHEARSAL_HOURS * 3600_000;
      got = await startRun(ev, { kind: "live", game: tryGameId(ev.play.id), title: title.value.trim() || ev.name, ends });
      const url = `#/event/${ev.id}/live/${got.run.id}`;
      if (win) win.location.href = new URL(url, location.href).href;
      else location.hash = url;
      rehearsing.value = true;
      await load();
      return;
    }
    const ends = kind.value === "open" && until.value ? new Date(`${until.value}T23:59:59`).getTime() : null;
    got = await startRun(props.event, { kind: kind.value, title: title.value.trim() || props.event.name, ends });
    location.hash = `#/event/${props.event.id}/live/${got.run.id}`;
  } catch (e) {
    win?.close();
    fail(e);
  } finally {
    busy.value = false;
  }
}
const when = (ms) => new Date(ms).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB", { dateStyle: "medium", timeStyle: "short" });
</script>

<template>
  <div v-if="accountsOn" class="live-panel">
    <h3>{{ t("live.title") }}</h3>
    <p class="hint">{{ t("live.intro") }}</p>
    <p v-if="!account.user" class="hint">{{ t("live.signIn") }}</p>
    <div v-else-if="!inAccount" class="row">
      <p class="hint">{{ t("live.notSaved") }}</p>
      <button :disabled="busy" @click="keep">{{ t("live.save") }}</button>
    </div>
    <template v-else>
      <div class="kinds" role="radiogroup">
        <label :class="{ on: kind === 'live' }">
          <input v-model="kind" type="radio" value="live" />
          <strong>{{ t("live.kindLive") }}</strong>
          <span>{{ t("live.kindLiveHint") }}</span>
        </label>
        <label :class="{ on: kind === 'open' }">
          <input v-model="kind" type="radio" value="open" />
          <strong>{{ t("live.kindOpen") }}</strong>
          <span>{{ t("live.kindOpenHint") }}</span>
        </label>
        <label :class="{ on: kind === 'rehearsal' }">
          <input v-model="kind" type="radio" value="rehearsal" />
          <strong>{{ t("live.kindRehearsal") }}</strong>
          <span>{{ t("live.kindRehearsalHint") }}</span>
        </label>
      </div>
      <div class="row">
        <label class="grow">{{ t("live.runTitle") }}
          <input v-model="title" type="text" dir="auto" :placeholder="event.name" maxlength="80" />
        </label>
        <label v-if="kind === 'open'">{{ t("live.ends") }}
          <input v-model="until" type="date" :min="new Date().toISOString().slice(0, 10)" />
        </label>
        <button class="primary" :disabled="busy || !event.stations.length" @click="start">
          {{ kind === "open" ? t("live.startOpen") : kind === "rehearsal" ? t("live.startRehearsal") : t("live.start") }}
        </button>
      </div>
      <div v-if="kind === 'open' && opensByHand.length" class="warn" role="note">
        <p>{{ t("live.byHand", { list: opensByHand.join(", "), n: opensByHand.length }) }}</p>
        <a :href="`#/event/${event.id}/qr`">🖨 {{ t("live.byHandQr") }}</a>
      </div>
      <p v-if="going" class="hint">{{ t(kind === "rehearsal" ? "live.replacesRehearsal" : "live.replaces") }}</p>
      <div v-if="rehearsing" class="next" role="status">
        <p>{{ t("live.rehearsalNext") }}</p>
        <button class="primary" @click="emit('try')">▶ {{ t("flow.tryGame") }}</button>
      </div>
      <p v-if="error" class="bad">{{ error }}</p>

      <template v-if="runs.length">
        <h4>{{ t("live.runs") }}</h4>
        <ul class="runs">
          <li v-for="r in runs" :key="r.id">
            <span class="k">{{ isRehearsal(r) ? "🧪" : r.kind === "open" ? "🌳" : "🏁" }}</span>
            <span class="name" dir="auto">{{ r.title }}</span>
            <span :class="['state', r.state]">{{ t(`live.state.${r.state}`) }}</span>
            <span class="muted">{{ when(r.created) }}</span>
            <span class="muted">{{ t("live.teamsCount", { n: r.teams, f: r.finished }) }}</span>
            <a class="button small" :href="`#/event/${event.id}/live/${r.id}`">{{ t("live.open") }}</a>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>

<style scoped>
.warn {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--warn-bg, #fef3c7);
  color: var(--warn, #92400e);
  font-size: 14px;
}
.next {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--ok-bg, #e7f3ea);
  font-size: 14px;
}
.next p {
  margin: 0;
  flex: 1 1 260px;
}
.warn p {
  margin: 0 0 6px;
}
.live-panel {
  margin: 18px 0;
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
h3,
h4 {
  margin: 0;
}
.hint {
  margin: 0;
}
.kinds {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}
.kinds label {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 8px;
  padding: 10px 12px;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
}
.kinds label.on {
  border-color: var(--accent-primary, #b5502a);
  background: color-mix(in srgb, var(--accent-primary, #b5502a) 7%, transparent);
}
.kinds input {
  grid-row: span 2;
  margin-top: 3px;
}
.kinds span {
  font-size: 13px;
  color: var(--muted);
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
}
.row label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.grow {
  flex: 1;
  min-width: 200px;
}
.runs {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.runs li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--border);
}
.name {
  font-weight: 600;
  flex: 1;
  min-width: 120px;
}
.state {
  font-size: 12px;
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--muted) 15%, transparent);
}
.state.on {
  background: color-mix(in srgb, #16a34a 18%, transparent);
}
.state.paused {
  background: color-mix(in srgb, #f59e0b 22%, transparent);
}
.muted {
  font-size: 13px;
  color: var(--muted);
}
.bad {
  margin: 0;
  color: var(--err);
}
</style>
