<script setup>
// The account page (#/account): who is signed in, what they may do, and each
// event: in the account, on this computer, or both, and what to do about it.
import { computed, onMounted, ref } from "vue";
import { LogOut, RefreshCw } from "lucide-vue-next";
import "./messages.js";
import "./pageMessages.js";
import "./adminMessages.js";
import { lang, t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { accountsOn } from "./config.js";
import { account, deleteAccount, signOut } from "./account.js";
import "../privacy/messages.js";
import { bringHere, refresh, saveEvent, startSync, sync, unsaved } from "./sync.js";
import { events, findEvent } from "../events/events.js";
import AccountBar from "./AccountBar.vue";
import AccountNews from "./AccountNews.vue";

onMounted(() => {
  if (!accountsOn) return;
  startSync();
  refresh();
});

const user = computed(() => account.user);
const kb = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (ms) => (ms ? new Date(ms).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] ?? "en-GB", { dateStyle: "medium", timeStyle: "short" }) : t("accp.never"));

// Every event, from the account's list and from this computer, once each.
const rows = computed(() => {
  const remote = new Map(sync.remote.map((r) => [r.id, r]));
  const list = events.map((ev) => {
    const r = remote.get(ev.id);
    const mine = !!user.value && ev.server?.user === user.value.id;
    const state = !mine ? "here" : ev.server.conflict ? "clash" : unsaved(ev) ? "unsaved" : "saved";
    return { id: ev.id, name: ev.name, state, here: true, size: r?.size || 0, updated: r?.updated || ev.server?.saved || 0 };
  });
  for (const r of sync.remote) if (!findEvent(r.id)) list.push({ id: r.id, name: r.name, state: "away", here: false, size: r.size || 0, updated: r.updated || 0 });
  return list.sort((a, b) => (b.updated || 0) - (a.updated || 0));
});
const total = computed(() => sync.remote.reduce((n, r) => n + (r.size || 0), 0));
const last = computed(() => Math.max(0, ...sync.remote.map((r) => r.updated || 0)));

async function act(row) {
  try {
    if (row.state === "away") {
      await bringHere(row.id);
      toast(t("acc.brought", { n: 1 }));
    } else if (row.state === "here") {
      if (await saveEvent(findEvent(row.id))) toast(t("acc.saved", { n: 1 }));
    }
  } catch (e) {
    sync.error = e.code || "server";
  }
}
// Deleting the account: its email typed again.
const deleting = ref(false);
const confirmText = ref("");
const deleteError = ref("");
const deleteBusy = ref(false);
const mayDelete = computed(() => confirmText.value.trim().toLowerCase() === String(account.user?.email || "").toLowerCase() && !deleteBusy.value);
async function deleteIt() {
  if (!mayDelete.value) return;
  deleteBusy.value = true;
  deleteError.value = "";
  const me = account.user.id;
  try {
    await deleteAccount(confirmText.value.trim());
    // What was saved in the account stays here, as this computer's own.
    for (const ev of events) if (ev.server?.user === me) ev.server = null;
    toast(t("accp.deleted"));
    location.hash = "#/events";
  } catch (e) {
    deleteError.value = e.code === "has-games" ? t("accp.deleteHasGames", { games: (e.data?.games || []).join(", ") }) : t(`acc.err.${e.code || "server"}`);
  } finally {
    deleteBusy.value = false;
  }
}

async function leave() {
  await signOut();
  location.hash = "#/events";
}
</script>

<template>
  <main class="account-page">
    <h1>{{ t("accp.title") }}</h1>

    <p v-if="!accountsOn" class="muted">{{ t("accp.off") }}</p>
    <template v-else-if="!user">
      <p class="muted">{{ t("accp.signIn") }}</p>
      <AccountBar />
    </template>

    <template v-else>
      <section class="card who">
        <img v-if="user.picture" :src="user.picture" alt="" referrerpolicy="no-referrer" />
        <div class="id">
          <strong>{{ user.name || user.email }}</strong>
          <span v-if="user.name" dir="ltr">{{ user.email }}</span>
          <span class="tags">
            <span class="tag">{{ t(`accp.role.${user.role === "admin" ? "admin" : "member"}`) }}</span>
            <span v-if="user.canPublish != null" class="tag" :class="{ off: !user.canPublish }">
              {{ t(user.canPublish ? "accp.canPublish" : "accp.cantPublish") }}
            </span>
          </span>
        </div>
      </section>

      <AccountNews :key="user.id" />

      <a v-if="user.role === 'admin'" class="card admin-link" href="#/admin">
        <strong>🛡️ {{ t("accp.adminLink") }}</strong>
        <span v-if="user.waiting" class="waiting">{{ t("accp.adminWaiting", { n: user.waiting }) }}</span>
      </a>

      <section class="stats" :aria-label="t('accp.events')">
        <div><span>{{ t("accp.events") }}</span><strong>{{ sync.remote.length }}</strong></div>
        <div><span>{{ t("accp.size") }}</span><strong dir="ltr">{{ sync.remote.length ? kb(total) : "—" }}</strong></div>
        <div><span>{{ t("accp.lastSaved") }}</span><strong>{{ when(last) }}</strong></div>
      </section>

      <p v-if="sync.error" class="bad" role="alert">{{ t(`acc.err.${sync.error}`) }}</p>

      <section class="card">
        <div class="head">
          <h2>{{ t("accp.list") }}</h2>
          <button class="ghost small" @click="refresh"><RefreshCw :size="14" aria-hidden="true" /> {{ t("accp.refresh") }}</button>
        </div>
        <p v-if="!rows.length" class="muted">{{ t("accp.none") }}</p>
        <table v-else>
          <thead>
            <tr><th>{{ t("accp.name") }}</th><th>{{ t("accp.state") }}</th><th>{{ t("accp.saved") }}</th><th>{{ t("accp.size") }}</th><th /></tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.id">
              <td>
                <a v-if="r.here" :href="`#/event/${r.id}`" dir="auto">{{ r.name }}</a>
                <span v-else dir="auto">{{ r.name }}</span>
              </td>
              <td :class="['st', r.state]">{{ t(`accp.st.${r.state}`) }}</td>
              <td>{{ r.state === "here" ? "—" : when(r.updated) }}</td>
              <td dir="ltr">{{ r.size ? kb(r.size) : "—" }}</td>
              <td class="act">
                <button v-if="r.state === 'away'" class="small" @click="act(r)">{{ t("accp.bring") }}</button>
                <button v-else-if="r.state === 'here'" class="small" @click="act(r)">{{ t("accp.save") }}</button>
                <a v-else :href="`#/event/${r.id}`" class="small-link">{{ t("accp.open") }}</a>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="card">
        <h2>{{ t("accp.kept") }}</h2>
        <p class="muted">{{ t("accp.keptText") }}</p>
        <button class="ghost" @click="leave"><LogOut :size="15" aria-hidden="true" /> {{ t("accp.signOutHere") }}</button>
        <p class="muted small">{{ t("accp.signOutNote") }}</p>
      </section>

      <section class="card danger">
        <h2>{{ t("accp.deleteTitle") }}</h2>
        <p class="muted">{{ t("accp.deleteText") }} <a href="privacy.html" target="_blank" rel="noopener">{{ t("privacy.link") }}</a></p>
        <button v-if="!deleting" class="ghost" @click="deleting = true">{{ t("accp.deleteStart") }}</button>
        <form v-else class="delete-form" @submit.prevent="deleteIt">
          <label>
            <span>{{ t("accp.deleteConfirm", { email: account.user.email }) }}</span>
            <input v-model="confirmText" type="email" dir="ltr" autocomplete="off" />
          </label>
          <div class="row">
            <button class="danger-btn" :disabled="!mayDelete">{{ t("accp.deleteGo") }}</button>
            <button type="button" class="ghost" @click="(deleting = false), (confirmText = '')">{{ t("accp.deleteCancel") }}</button>
          </div>
          <p v-if="deleteError" class="err" role="alert">{{ deleteError }}</p>
        </form>
      </section>
    </template>
  </main>
</template>

<style scoped>
.account-page {
  max-width: 900px;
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
  margin: 0 0 8px;
  font-size: 1.1rem;
}
.card {
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
}
.who {
  display: flex;
  align-items: center;
  gap: 14px;
}
.who img {
  width: 56px;
  height: 56px;
  border-radius: 50%;
}
.id {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.id strong {
  font-size: 1.15rem;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.tag {
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ok, #2e7d32) 14%, transparent);
}
.tag.off {
  background: color-mix(in srgb, var(--muted) 16%, transparent);
}
.admin-link {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: inherit;
  text-decoration: none;
}
.admin-link .waiting {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 13px;
  background: color-mix(in srgb, var(--warn, #b26a00) 16%, transparent);
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
}
.stats div {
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
  font-size: 1.25rem;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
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
}
th {
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}
.st.clash {
  color: var(--warn);
}
.st.here,
.st.away {
  color: var(--muted);
}
.act {
  text-align: end;
  white-space: nowrap;
}
.muted {
  margin: 0 0 10px;
  color: var(--muted);
}
.muted.small {
  font-size: 13px;
  margin: 8px 0 0;
}
.bad {
  margin: 0;
  color: var(--err);
}
@media (max-width: 640px) {
  th:nth-child(3),
  td:nth-child(3),
  th:nth-child(4),
  td:nth-child(4) {
    display: none;
  }
}
.danger h2 {
  color: var(--err);
}
.delete-form label {
  display: grid;
  gap: 6px;
  margin-bottom: 10px;
}
.delete-form input {
  max-width: 340px;
}
.delete-form .row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.danger-btn {
  background: var(--err);
  border-color: var(--err);
  color: #fff;
}
.danger-btn:disabled {
  opacity: 0.5;
}
.err {
  color: var(--err);
}
</style>
