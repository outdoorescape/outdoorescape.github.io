<script setup>
// The list of events, and a form to start a new one.
import { ref } from "vue";
import "./messages.js";
import { t } from "../i18n.js";
import {
  clashes,
  createEvent,
  deleteEvent,
  downloadJson,
  events,
  exportEvents,
  exportFileName,
  importEvents,
  readEventsFile,
} from "./events.js";

const name = ref("");
function create() {
  if (!name.value.trim()) return;
  const event = createEvent(name.value);
  name.value = "";
  location.hash = `#/event/${event.id}`;
}
// Sharing: a backup of every event, or events from someone else's file.
const fileInput = ref(null);
const notice = ref(null); // { ok, text }
function backup() {
  downloadJson(exportEvents(), exportFileName(null));
}
async function importFile(e) {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  let list;
  try {
    list = readEventsFile(JSON.parse(await file.text()));
  } catch {
    notice.value = { ok: false, text: t("ev.importBad") };
    return;
  }
  const same = clashes(list);
  const replace = same.length > 0 && confirm(t("ev.importClash", { n: same.length }));
  const r = importEvents(list, { replace });
  let text = t("ev.imported", { n: r.added + r.replaced });
  if (r.imagesDropped) text += " " + t("ev.importNoRoom", { n: r.imagesDropped });
  notice.value = { ok: !r.imagesDropped, text };
}
function remove(event) {
  if (confirm(t("ev.confirmDelete", { name: event.name }))) deleteEvent(event.id);
}
</script>

<template>
  <main class="events-home">
    <h1>{{ t("ev.heading") }}</h1>
    <p class="lead">{{ t("ev.lead") }}</p>

    <form class="create" @submit.prevent="create">
      <label for="ev-new">{{ t("ev.newName") }}</label>
      <div class="create-row">
        <input id="ev-new" type="text" dir="auto" v-model="name" :placeholder="t('ev.newPlaceholder')" />
        <button class="primary" type="submit" :disabled="!name.trim()">{{ t("ev.create") }}</button>
      </div>
    </form>

    <div class="share">
      <button @click="fileInput.click()">📂 {{ t("ev.import") }}</button>
      <button @click="backup" :disabled="!events.length">💾 {{ t("ev.backup") }}</button>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="importFile" />
      <span class="share-hint">{{ t("ev.shareHint") }}</span>
    </div>
    <p v-if="notice" :class="['notice', notice.ok ? 'ok' : 'bad']">{{ notice.text }}</p>

    <p v-if="!events.length" class="none">{{ t("ev.none") }}</p>
    <ul v-else class="list">
      <li v-for="e in events" :key="e.id">
        <a :href="`#/event/${e.id}`" class="name">{{ e.name }}</a>
        <span class="count">{{ t("ev.stationsCount", { n: e.stations.length }) }}</span>
        <a :href="`#/event/${e.id}`" class="open">{{ t("ev.open") }}</a>
        <button class="delete" @click="remove(e)" :title="t('ev.delete')">✕</button>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.events-home {
  max-width: 760px;
  margin: 0 auto;
  padding: 36px 24px 60px;
}
h1 {
  font-size: 28px;
}
.lead {
  color: var(--muted);
  margin: 8px 0 24px;
  line-height: 1.5;
}
.create {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 24px;
}
.create-row {
  display: flex;
  gap: 10px;
}
.create-row input {
  flex: 1;
}
.none {
  color: var(--muted);
}
.share {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
}
.share-hint {
  color: var(--muted);
  font-size: 13px;
  flex-basis: 100%;
}
.notice {
  margin: 0 0 16px;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 14px;
}
.notice.ok {
  background: #e3f1e8;
  color: var(--ok);
}
.notice.bad {
  background: #fdecea;
  color: var(--err);
}
.list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.list li {
  display: flex;
  align-items: center;
  gap: 14px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 16px;
}
.name {
  font-weight: 700;
  font-size: 16px;
  color: var(--rock);
  text-decoration: none;
  flex: 1;
}
.count {
  color: var(--muted);
  font-size: 14px;
}
.open {
  color: var(--copper);
  font-weight: 600;
  text-decoration: none;
}
.delete {
  padding: 4px 10px;
}
</style>
