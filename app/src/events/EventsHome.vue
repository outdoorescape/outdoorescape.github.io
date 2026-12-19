<script setup>
// The list of events, and a form to start a new one.
import { ref } from "vue";
import "./messages.js";
import { t } from "../i18n.js";
import { createEvent, deleteEvent, events } from "./events.js";

const name = ref("");
function create() {
  if (!name.value.trim()) return;
  const event = createEvent(name.value);
  name.value = "";
  location.hash = `#/event/${event.id}`;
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
  background: #fffdfb;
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
  background: #fffdfb;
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
