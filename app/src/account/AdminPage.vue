<script setup>
// The admin page (#/admin): games waiting for approval, the last decisions,
// and the people with accounts: who publishes directly, who is an admin, who
// is blocked. The server checks every call; this page only shows the way.
import { computed, onMounted, ref, watch } from "vue";
import { RefreshCw } from "lucide-vue-next";
import "./adminMessages.js";
import { lang, t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { account } from "./account.js";
import { accountsOn } from "./config.js";
import { approve, getRequest, listOpenRuns, listRequests, listUsers, reject, setUser } from "./admin.js";
import { SITE } from "../publish/github.js";

const isAdmin = computed(() => account.user?.role === "admin");
const tab = ref("waiting");
const error = ref("");
const busy = ref(false);
function fail(e) {
  const key = `adm.err.${e.code || "failed"}`;
  const text = t(key);
  error.value = text === key ? t("adm.err.failed") : text;
}

const when = (ms) => (ms ? new Date(ms).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] ?? "en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—");
const kb = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

// The games left up for anyone passing by, across all accounts.
const games = ref([]);
const ago = (ms) => {
  if (!ms) return t("adm.never");
  const d = Math.floor((Date.now() - ms) / 86400_000);
  return d < 1 ? t("adm.today") : t("adm.daysAgo", { n: d });
};

// Requests
const waiting = ref([]);
const done = ref([]);
const open = ref(null); // { id, html } of the one being looked at
const notes = ref({});

async function loadWaiting() {
  waiting.value = await listRequests("waiting");
  if (account.user) {
    account.user.waiting = waiting.value.length;
    if (account.user.news) account.user.news.waiting = waiting.value.length;
  }
}
async function look(r) {
  if (open.value?.id === r.id) return (open.value = null);
  open.value = { id: r.id, html: null };
  try {
    const { files } = await getRequest(r.id);
    if (open.value?.id === r.id) open.value.html = files.find((f) => f.name === "index.html")?.text || "";
  } catch (e) {
    open.value = null;
    fail(e);
  }
}
async function decide(r, yes) {
  busy.value = true;
  error.value = "";
  try {
    if (yes) await approve(r.id);
    else await reject(r.id, (notes.value[r.id] || "").trim());
    toast(t(yes ? "adm.approved" : "adm.rejected", { title: r.title }));
    if (open.value?.id === r.id) open.value = null;
    await loadWaiting();
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}

// People
const people = ref([]);
const search = ref("");
const shown = computed(() => {
  const q = search.value.trim().toLowerCase();
  return q ? people.value.filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q)) : people.value;
});
async function change(person, key, value, input) {
  if (key === "blocked" && value && !confirm(t("adm.blockAsk", { name: person.name || person.email }))) {
    input.checked = false;
    return;
  }
  error.value = "";
  try {
    Object.assign(person, await setUser(person.id, { [key]: value }));
  } catch (e) {
    input.checked = !value;
    fail(e);
  }
}

async function load() {
  if (!isAdmin.value) return;
  error.value = "";
  try {
    if (tab.value === "waiting") await loadWaiting();
    else if (tab.value === "done") done.value = await listRequests("done");
    else if (tab.value === "games") games.value = await listOpenRuns();
    else people.value = await listUsers();
  } catch (e) {
    fail(e);
  }
}
onMounted(load);
watch([tab, isAdmin], load);
</script>

<template>
  <main class="admin-page">
    <h1>{{ t("adm.title") }}</h1>
    <p v-if="!accountsOn || !isAdmin" class="muted">{{ t("adm.notAdmin") }}</p>

    <template v-else>
      <div class="tabs" role="tablist">
        <button v-for="k in ['waiting', 'done', 'games', 'people']" :key="k" role="tab" :aria-selected="tab === k" :class="{ on: tab === k }" @click="tab = k">
          {{ t(`adm.tab.${k}`) }}<span v-if="k === 'waiting' && waiting.length" class="count">{{ waiting.length }}</span>
        </button>
        <button class="ghost small refresh" @click="load"><RefreshCw :size="14" aria-hidden="true" /> {{ t("adm.refresh") }}</button>
      </div>

      <p v-if="error" class="bad" role="alert">{{ error }}</p>

      <!-- Waiting for approval -->
      <section v-if="tab === 'waiting'" class="list">
        <p v-if="!waiting.length" class="muted">{{ t("adm.noneWaiting") }}</p>
        <article v-for="r in waiting" :key="r.id" class="card req">
          <div class="req-head">
            <div>
              <h2 dir="auto">{{ r.title }}</h2>
              <p class="meta">
                <span>{{ t("adm.address") }}: <bdi dir="ltr">{{ SITE }}{{ r.slug }}/</bdi></span>
                <span v-if="r.entry.stations">{{ t("adm.stations", { n: r.entry.stations }) }}</span>
                <span dir="ltr">{{ kb(r.size) }}</span>
              </p>
              <p v-if="r.entry.lead" class="lead" dir="auto">{{ r.entry.lead }}</p>
              <p v-if="r.replaces" class="meta">↪ {{ t("adm.replaces", { old: r.replaces }) }}</p>
              <p v-if="r.entry.organisers" class="meta">🔐 {{ t("adm.organisers") }}</p>
            </div>
            <div class="who">
              <img v-if="r.user.picture" :src="r.user.picture" alt="" referrerpolicy="no-referrer" />
              <div>
                <span class="small muted-text">{{ t("adm.sentBy") }}</span>
                <strong dir="auto">{{ r.user.name || r.user.email }}</strong>
                <span class="small" dir="ltr">{{ r.user.email }}</span>
                <span class="small muted-text">{{ t("adm.sent") }} {{ when(r.created) }}</span>
              </div>
            </div>
          </div>

          <button class="link" @click="look(r)">{{ open?.id === r.id ? t("adm.hide") : t("adm.look") }}</button>
          <div v-if="open?.id === r.id" class="preview">
            <p class="small muted-text">{{ t("adm.previewNote") }}</p>
            <p v-if="open.html === null" class="muted">{{ t("adm.loading") }}</p>
            <!-- Scripts run, but apart from the studio: no same-origin, so it can't read anything here. -->
            <iframe v-else :srcdoc="open.html" sandbox="allow-scripts" referrerpolicy="no-referrer" :title="r.title" />
          </div>

          <label class="note">
            <span>{{ t("adm.note") }}</span>
            <textarea v-model="notes[r.id]" rows="2" :placeholder="t('adm.notePlaceholder')" dir="auto" />
          </label>
          <div class="row">
            <button class="primary" :disabled="busy" @click="decide(r, true)">{{ t("adm.approve") }}</button>
            <button :disabled="busy" @click="decide(r, false)">{{ t("adm.reject") }}</button>
          </div>
        </article>
      </section>

      <!-- Recent decisions -->
      <section v-else-if="tab === 'done'" class="card">
        <p v-if="!done.length" class="muted">{{ t("adm.noneDone") }}</p>
        <table v-else>
          <tbody>
            <tr v-for="r in done" :key="r.id">
              <td>
                <strong dir="auto">{{ r.title }}</strong>
                <div class="small" dir="ltr">{{ r.slug }}</div>
              </td>
              <td dir="auto">{{ r.user.name || r.user.email }}</td>
              <td :class="['st', r.state]">
                {{ t(`adm.state.${r.state}`) }}
                <div v-if="r.decidedBy" class="small muted-text">{{ t("adm.by", { name: r.decidedBy }) }}</div>
              </td>
              <td class="small">{{ when(r.decided) }}</td>
              <td class="small" dir="auto">{{ r.note }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Games left up for anyone: how each is doing -->
      <section v-else-if="tab === 'games'" class="card">
        <p class="muted">{{ t("adm.gamesNote") }}</p>
        <p v-if="!games.length" class="muted">{{ t("adm.noGames") }}</p>
        <table v-else>
          <thead>
            <tr>
              <th>{{ t("adm.game") }}</th>
              <th class="wide">{{ t("adm.owner") }}</th>
              <th>{{ t("adm.played") }}</th>
              <th class="wide">{{ t("adm.lastPlayer") }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in games" :key="g.id" :class="{ blocked: g.state === 'over' }">
              <td>
                <strong dir="auto">{{ g.title || g.event_name }}</strong>
                <div class="small">{{ t(`adm.state.${g.state}`) }} · {{ when(g.created) }}<template v-if="g.ends"> → {{ when(g.ends) }}</template></div>
              </td>
              <td class="small wide" dir="auto">{{ g.owner_name || g.owner_email }}</td>
              <td>{{ t("adm.playedCount", { n: g.teams, f: g.finished }) }}</td>
              <td class="small wide">{{ ago(g.last_seen) }}</td>
              <td><a class="button small" :href="`#/event/${g.event_id}/live/${g.id}`">{{ t("adm.openGame") }}</a></td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- People -->
      <section v-else class="card">
        <p class="muted">{{ t("adm.peopleNote") }}</p>
        <input v-model="search" type="search" class="search" :placeholder="t('adm.search')" />
        <table>
          <thead>
            <tr>
              <th>{{ t("adm.person") }}</th>
              <th class="wide">{{ t("adm.joined") }} / {{ t("adm.seen") }}</th>
              <th class="wide">{{ t("adm.counts") }}</th>
              <th>{{ t("adm.canPublish") }}</th>
              <th>{{ t("adm.admin") }}</th>
              <th>{{ t("adm.blocked") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in shown" :key="p.id" :class="{ blocked: p.blocked }">
              <td>
                <div class="person">
                  <img v-if="p.picture" :src="p.picture" alt="" referrerpolicy="no-referrer" />
                  <div>
                    <strong dir="auto">{{ p.name || p.email }}</strong>
                    <span v-if="p.id === account.user.id" class="small muted-text"> {{ t("adm.you") }}</span>
                    <div class="small" dir="ltr">{{ p.email }}</div>
                  </div>
                </div>
              </td>
              <td class="small wide">{{ when(p.created) }}<br />{{ when(p.seen) }}</td>
              <td class="wide" dir="ltr">{{ p.events }} · {{ p.games }} · {{ p.waiting }}</td>
              <td><input type="checkbox" :checked="p.canPublish || p.role === 'admin'" :disabled="p.role === 'admin'" @change="change(p, 'canPublish', $event.target.checked, $event.target)" /></td>
              <td><input type="checkbox" :checked="p.role === 'admin'" :disabled="p.id === account.user.id" @change="change(p, 'admin', $event.target.checked, $event.target)" /></td>
              <td><input type="checkbox" :checked="p.blocked" :disabled="p.id === account.user.id" @change="change(p, 'blocked', $event.target.checked, $event.target)" /></td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </main>
</template>

<style scoped>
.admin-page {
  max-width: 1000px;
  margin: 0 auto;
  padding: 28px 20px 60px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
h1 {
  margin: 0;
}
h2 {
  margin: 0 0 6px;
  font-size: 1.1rem;
}
.card {
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  border-bottom: 1px solid var(--border);
  padding-bottom: 8px;
}
.tabs button[role="tab"] {
  border-radius: 999px;
  padding: 6px 14px;
}
.tabs button.on {
  background: var(--accent, #2f6f4f);
  color: #fff;
  border-color: transparent;
}
.tabs .refresh {
  margin-inline-start: auto;
}
.count {
  margin-inline-start: 6px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 12px;
  background: color-mix(in srgb, currentColor 20%, transparent);
}
.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.req {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.req-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
}
.meta {
  margin: 2px 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 13px;
  color: var(--muted);
}
.lead {
  margin: 6px 0 0;
  max-width: 60ch;
}
.who,
.person {
  display: flex;
  gap: 10px;
  align-items: center;
}
.who > div {
  display: flex;
  flex-direction: column;
}
.who img,
.person img {
  width: 36px;
  height: 36px;
  border-radius: 50%;
}
.preview {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.preview iframe {
  width: 100%;
  height: 520px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #fff;
}
.note {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.note textarea {
  font: inherit;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.search {
  width: 100%;
  max-width: 320px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  margin-bottom: 8px;
  font: inherit;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
th,
td {
  text-align: start;
  padding: 8px 6px;
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
}
th {
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}
tr.blocked {
  opacity: 0.55;
}
.st.approved {
  color: var(--ok, #2e7d32);
}
.st.rejected {
  color: var(--err, #c62828);
}
.small {
  font-size: 12px;
}
.muted,
.muted-text {
  color: var(--muted);
}
.muted {
  margin: 0;
}
.bad {
  margin: 0;
  color: var(--err);
}
@media (max-width: 640px) {
  .wide {
    display: none;
  }
}
</style>
