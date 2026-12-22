<script setup>
// The phone game in a run. A live game: join with a team name, and the
// organisers see the team's progress, can open a station for everyone and
// send a message. A long-lived game: joined quietly, counted, with a fastest
// table at the end and a way to report a problem at a station.
// Without a server, or when no run is on, this shows nothing and the game
// plays on its own as always.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { api, hasServer } from "../account/api.js";
import { clockText, loadJoin, markSent, saveJoin, unsent } from "./live.js";

const props = defineProps({
  state: { type: Object, required: true }, // the game's progress (meta, open, solved, times, hints)
  words: { type: Object, required: true },
  finale: { type: Boolean, default: false },
});
const emit = defineEmits(["release", "joined"]);

const gameId = computed(() => props.state.meta?.id || "");
const run = ref(null); // the run that's on: { id, kind, title, state, n, ends, msg }
const join = ref(null); // { run, team, key, name, sent, msgSeen, applied }
const name = ref("");
const later = ref(false); // "not now" for this visit
const err = ref("");
const busy = ref(false);
const board = ref(null);
let timer = null;

const live = computed(() => run.value?.kind === "live");
const joined = computed(() => !!join.value && join.value.run === run.value?.id);
const message = computed(() => (joined.value && run.value?.msg && run.value.msg.at > (join.value.msgSeen || 0) ? run.value.msg : null));

async function find() {
  if (!hasServer() || !gameId.value) return;
  try {
    run.value = (await api(`/play/${gameId.value}`)).run;
  } catch {
    return; // offline: play on, try again later
  }
  join.value = loadJoin(gameId.value);
  // A new run of the game: what this phone joined before is over.
  if (join.value && join.value.run !== run.value?.id && run.value) join.value = null;
  if (run.value && !joined.value && run.value.kind === "open") await enter("");
  if (joined.value) tick();
}

async function enter(as) {
  busy.value = true;
  err.value = "";
  try {
    const got = await api(`/play/runs/${run.value.id}/join`, { method: "POST", body: { name: as } });
    join.value = { run: run.value.id, team: got.team, key: got.key, name: got.name, sent: {}, msgSeen: 0, applied: [] };
    saveJoin(gameId.value, join.value);
    emit("joined", Date.now());
    tick();
  } catch (e) {
    err.value = e.code === "name" ? props.words.needName : props.words.offline;
  } finally {
    busy.value = false;
  }
}

// Tell the server what's new, and hear what the organisers did.
async function tick(extra = {}) {
  clearTimeout(timer);
  if (!joined.value) return;
  const j = join.value;
  const events = unsent(props.state, j.sent);
  try {
    const got = await api(`/play/runs/${j.run}/teams/${j.team}`, { method: "POST", body: { key: j.key, events, ...extra } });
    run.value = got.run;
    j.sent = markSent(j.sent, events);
    for (const [i, code] of Object.entries(got.opens || {}))
      if (!j.applied.includes(+i)) {
        j.applied.push(+i);
        emit("release", +i, code);
      }
    saveJoin(gameId.value, j);
  } catch (e) {
    if (e.status === 403 || e.status === 404) {
      // The run is gone, or this phone's place in it: play on alone.
      saveJoin(gameId.value, null);
      join.value = null;
      return;
    }
  }
  if (run.value?.state === "over") return;
  // A live game is watched: report often. A long-lived one, now and then.
  timer = setTimeout(tick, live.value ? 8000 : 60000);
}

function seenMessage() {
  join.value.msgSeen = run.value.msg.at;
  saveJoin(gameId.value, join.value);
}

// Progress made: report it soon, not at the next round.
watch(
  () => JSON.stringify([props.state.times, props.state.hints]),
  () => {
    if (joined.value) {
      clearTimeout(timer);
      timer = setTimeout(tick, 800);
    }
  },
);

// The end: the fastest table, and (long-lived) a name for it.
const named = ref(false);
async function loadBoard() {
  if (!joined.value) return;
  try {
    board.value = await api(`/play/runs/${join.value.run}/board`);
  } catch {
    board.value = null;
  }
}
watch(
  () => props.finale && joined.value,
  async (end) => {
    if (!end) return;
    await tick();
    loadBoard();
  },
  { immediate: true },
);
async function saveName() {
  const n = name.value.trim();
  if (!n) return;
  await tick({ name: n });
  join.value.name = n;
  saveJoin(gameId.value, join.value);
  named.value = true;
  loadBoard();
}

// A problem at a station (long-lived games): a poster gone, a place out of reach.
const reporting = ref(false);
const reportAt = ref(1);
const reportText = ref("");
const reported = ref(false);
async function sendReport() {
  if (!reportText.value.trim()) return;
  try {
    await api(`/play/runs/${join.value.run}/report`, { method: "POST", body: { team: join.value.team, key: join.value.key, i: reportAt.value - 1, text: reportText.value } });
    reported.value = true;
    reporting.value = false;
    reportText.value = "";
  } catch {
    err.value = props.words.offline;
  }
}

onMounted(find);
watch(gameId, find);
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <template v-if="run">
    <!-- A live game is on: join it as a team. -->
    <section v-if="live && !joined && !later && run.state !== 'over'" class="live card">
      <h2>🏁 {{ words.liveOn }}</h2>
      <p v-if="run.title" class="title">{{ run.title }}</p>
      <p>{{ words.joinHow }}</p>
      <form class="join" @submit.prevent="enter(name)">
        <input v-model="name" dir="auto" maxlength="40" :placeholder="words.teamName" autocomplete="off" />
        <button class="go" :disabled="busy || !name.trim()">{{ words.join }}</button>
      </form>
      <p v-if="err" class="bad">{{ err }}</p>
      <button class="link" @click="later = true">{{ words.notNow }}</button>
    </section>

    <template v-if="joined">
      <p v-if="live" class="live-line">🏁 {{ words.playingAs(join.name) }}</p>
      <p v-if="run.state === 'paused'" class="banner">⏸ {{ words.paused }}</p>
      <p v-else-if="run.state === 'over' && !finale" class="banner">🏁 {{ words.over }}</p>
      <div v-if="message" class="banner msg" role="status">
        <span>📣 {{ message.text }}</span>
        <button class="ghost small" @click="seenMessage">{{ words.gotIt }}</button>
      </div>

      <!-- At the end of the game, under the finale. -->
      <Teleport to="#live-end" defer>
      <section v-if="finale && board" class="card board">
        <h2>🏆 {{ words.board }}</h2>
        <p class="small">{{ words.counts(board.started, board.finished) }}</p>
        <form v-if="!live && !named" class="join" @submit.prevent="saveName">
          <input v-model="name" dir="auto" maxlength="40" :placeholder="words.yourName" autocomplete="off" />
          <button class="go" :disabled="!name.trim()">{{ words.addName }}</button>
        </form>
        <h3 v-if="!live && board.today.length">{{ words.today }}</h3>
        <ol v-if="!live && board.today.length">
          <li v-for="(r, k) in board.today" :key="'t' + k"><span dir="auto">{{ r.name }}</span><b dir="ltr">{{ clockText(r.ms) }}</b></li>
        </ol>
        <h3 v-if="!live">{{ words.allTime }}</h3>
        <ol>
          <li v-for="(r, k) in board.fastest" :key="k" :class="{ me: r.name === join.name }"><span dir="auto">{{ r.name }}</span><b dir="ltr">{{ clockText(r.ms) }}</b></li>
        </ol>
      </section>

      <div v-if="!live" class="problem">
        <button v-if="!reporting && !reported" class="link" @click="reporting = true">⚠️ {{ words.report }}</button>
        <p v-if="reported" class="small">✓ {{ words.reported }}</p>
        <form v-if="reporting" class="report" @submit.prevent="sendReport">
          <label>{{ words.reportAt }}
            <select v-model.number="reportAt">
              <option v-for="i in run.n" :key="i" :value="i">{{ i }}</option>
            </select>
          </label>
          <textarea v-model="reportText" dir="auto" maxlength="500" :placeholder="words.reportWhat" />
          <div class="row">
            <button class="go" :disabled="!reportText.trim()">{{ words.send }}</button>
            <button type="button" class="ghost small" @click="reporting = false">{{ words.cancel }}</button>
          </div>
        </form>
      </div>
      </Teleport>
    </template>
  </template>
</template>

<style scoped>
.card {
  margin: 12px 0;
  padding: 16px;
  border-radius: 16px;
  background: var(--bg-card);
  border: 1.5px solid var(--accent-primary);
}
.card h2 {
  margin: 0 0 6px;
  font-size: 1.15rem;
}
.title {
  margin: 0 0 6px;
  font-weight: 700;
}
.join {
  display: flex;
  gap: 8px;
  margin: 10px 0 4px;
}
.join input {
  flex: 1;
  min-width: 0;
  font: inherit;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: var(--bg-page, #fff);
  color: inherit;
}
.go {
  border: 0;
  border-radius: 12px;
  padding: 10px 16px;
  background: var(--accent-primary);
  color: var(--on-accent, #fff);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.go:disabled {
  opacity: 0.5;
}
.ghost {
  font: inherit;
  cursor: pointer;
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: transparent;
  color: inherit;
  border-radius: 12px;
  padding: 6px 12px;
}
.link {
  border: 0;
  background: none;
  padding: 4px 0;
  color: var(--ink-muted);
  font: inherit;
  font-size: 14px;
  text-decoration: underline;
  cursor: pointer;
}
.live-line {
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--ink-muted);
  text-align: center;
}
.banner {
  margin: 10px 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--accent-highlight, #f5b942) 30%, var(--bg-card));
  font-weight: 600;
}
.banner.msg {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.board ol {
  margin: 6px 0 10px;
  padding-inline-start: 22px;
}
.board li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 3px 0;
}
.board li.me {
  font-weight: 800;
}
.board h3 {
  margin: 10px 0 0;
  font-size: 1rem;
}
.small {
  font-size: 14px;
  color: var(--ink-muted);
  margin: 0;
}
.bad {
  color: var(--err, #b42318);
  margin: 4px 0;
}
.problem {
  margin: 16px 0 4px;
  text-align: center;
}
.report {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: start;
}
.report textarea {
  min-height: 70px;
  font: inherit;
  padding: 8px 10px;
  border-radius: 12px;
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: var(--bg-page, #fff);
  color: inherit;
}
.row {
  display: flex;
  gap: 8px;
}
</style>
