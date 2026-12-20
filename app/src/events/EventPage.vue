<script setup>
// One event: its name, its stations in order and the print buttons.
import { computed, ref } from "vue";
import "./messages.js";
import "./pageMessages.js";
import { CHALLENGES } from "../challenges.js";
import { lang, t } from "../i18n.js";
import {
  addStation,
  challengeOf,
  deleteEvent,
  downloadJson,
  exportEvents,
  exportFileName,
  findEvent,
  moveStation,
  removeStation,
} from "./events.js";

const props = defineProps({ eventId: { type: String, required: true } });
const event = computed(() => findEvent(props.eventId));
const ready = CHALLENGES.filter((c) => c.component);
const newType = ref(ready[0].id);

function add() {
  addStation(event.value, newType.value);
}
function remove(st, i) {
  if (confirm(t("ev.confirmRemove", { n: i + 1 }))) removeStation(event.value, st.id);
}
function share() {
  downloadJson(exportEvents([event.value.id]), exportFileName(event.value));
}
function removeEvent() {
  if (!confirm(t("ev.confirmDelete", { name: event.value.name }))) return;
  deleteEvent(event.value.id);
  location.hash = "#/events";
}
</script>

<template>
  <main class="event-page">
    <p v-if="!event" class="none">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
    <template v-else>
      <div class="name-row">
        <label for="ev-name">{{ t("ev.name") }}</label>
        <input id="ev-name" type="text" dir="auto" v-model="event.name" class="name" />
      </div>

      <section>
        <h2>{{ t("ev.stations") }}</h2>
        <p v-if="!event.stations.length" class="none">{{ t("ev.noStations") }}</p>
        <ol class="stations">
          <li v-for="(st, i) in event.stations" :key="st.id" class="station">
            <div class="head">
              <span class="no">{{ i + 1 }}</span>
              <span class="icon">{{ challengeOf(st)?.icon }}</span>
              <strong>{{ challengeOf(st)?.name[lang] }}</strong>
              <a class="edit" :href="`#/event/${event.id}/station/${st.id}`">✎ {{ t("ev.edit") }}</a>
              <span class="tools">
                <button @click="moveStation(event, i, -1)" :disabled="i === 0" :title="t('ev.moveUp')">↑</button>
                <button @click="moveStation(event, i, 1)" :disabled="i === event.stations.length - 1" :title="t('ev.moveDown')">↓</button>
                <button @click="remove(st, i)" :title="t('ev.remove')">✕</button>
              </span>
            </div>
            <div class="fields">
              <label>
                <span>{{ t("ev.title") }}</span>
                <input type="text" dir="auto" v-model="st.title" :placeholder="t('ev.titlePlaceholder')" />
              </label>
              <label>
                <span>{{ t("ev.location") }}</span>
                <input type="text" dir="auto" v-model="st.location" :placeholder="t('ev.locationPlaceholder')" />
              </label>
              <label>
                <span>{{ t("ev.opens") }}</span>
                <input type="text" dir="auto" v-model="st.opens" :placeholder="t('ev.opensPlaceholder')" />
              </label>
            </div>
          </li>
        </ol>

        <div class="add">
          <label for="ev-type">{{ t("ev.add") }}</label>
          <div class="add-row">
            <select id="ev-type" v-model="newType">
              <option v-for="c in ready" :key="c.id" :value="c.id">{{ c.icon }} {{ c.name[lang] }}</option>
            </select>
            <button class="primary" @click="add">{{ t("ev.addButton") }}</button>
          </div>
          <p class="hint">{{ t("ev.addHint") }}</p>
        </div>
      </section>

      <section class="print">
        <h2>{{ t("ev.print") }}</h2>
        <p class="hint">{{ t("ev.printHint") }}</p>
        <label class="check"><input type="checkbox" v-model="event.stationTags" /> {{ t("ev.stationTags") }}</label>
        <div class="print-row">
          <a class="button primary" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/players`">
            🖨 {{ t("ev.printPlayers") }}
          </a>
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/gm`">
            🖨 {{ t("ev.printGm") }}
          </a>
        </div>
      </section>

      <section class="web">
        <h2>{{ t("gp.nav") }}</h2>
        <p class="hint">{{ t("gp.openHint") }}</p>
        <div><a class="button" :href="`#/event/${event.id}/page`">{{ t("gp.open") }}</a></div>
      </section>

      <section class="share">
        <h2>{{ t("ev.share") }}</h2>
        <p class="hint">{{ t("ev.shareEventHint") }}</p>
        <div><button @click="share">💾 {{ t("ev.shareButton") }}</button></div>
      </section>

      <button class="delete-event" @click="removeEvent">{{ t("ev.delete") }}</button>
    </template>
  </main>
</template>

<style scoped>
.event-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 28px 24px 60px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.name {
  font-size: 22px;
  font-weight: 700;
}
h2 {
  font-size: 18px;
  margin-bottom: 10px;
}
.none,
.hint {
  color: var(--muted);
  font-size: 14px;
}
.stations {
  list-style: none;
  padding: 0;
  margin: 0 0 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.station {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 14px;
}
.head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.no {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--bg-inverse);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 13px;
}
.icon {
  color: var(--copper);
  font-size: 18px;
}
.edit {
  color: var(--copper);
  font-weight: 600;
  text-decoration: none;
  margin-inline-start: 6px;
}
.tools {
  margin-inline-start: auto;
  display: flex;
  gap: 4px;
}
.tools button {
  padding: 3px 9px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-top: 10px;
}
.fields label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--muted);
  margin: 0;
}
.add-row,
.print-row {
  display: flex;
  gap: 10px;
}
.add-row select {
  flex: 1;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0 12px;
  font-weight: normal;
}
.button {
  display: inline-block;
  padding: 9px 16px;
  border-radius: 8px;
  background: var(--tint);
  color: var(--rock);
  font-weight: 600;
  text-decoration: none;
}
.button.primary {
  background: var(--copper);
  color: var(--on-accent);
}
.button.disabled {
  opacity: 0.45;
  pointer-events: none;
}
.delete-event {
  align-self: flex-start;
  color: #a33;
}
</style>
