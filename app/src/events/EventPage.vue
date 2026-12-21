<script setup>
// One event: the game's flow at a glance, then tabs for its stations,
// printing, its web pages and sharing.
import { computed, reactive, ref } from "vue";
import "./messages.js";
import "./pageMessages.js";
import "./flowMessages.js";
import { CHALLENGES } from "../challenges.js";
import { lang, t } from "../i18n.js";
import { convert, METHODS } from "../tools/lockcode/lockcode.js";
import "../tools/lockcode/messages.js";
import {
  addStation,
  challengeOf,
  downloadJson,
  duplicateEvent,
  duplicateStation,
  events as allEvents,
  exportEvents,
  exportFileName,
  findEvent,
  gameTheme,
  moveStation,
  moveStationTo,
  removeStation,
  stationKey,
} from "./events.js";
import { prepareTry } from "./tryout.js";
import { STORIES } from "./stories.js";
import { THEMES } from "../theme.js";
import { captureSheets, sheetStyles } from "./capture.js";
import "./publishMessages.js";
import { checkFlow, lockTypeOf } from "./flow.js";
import { keysIn } from "../play/gamelink.js";
import { HAS_CODE, LOCK_TYPES, PHONE_LOCKS, sameCode, symbols } from "../locks/locks.js";
import GpsPlace from "../locks/GpsPlace.vue";
import LockSim from "../locks/LockSim.vue";
import StationThumb from "./StationThumb.vue";
import PlayPanel from "./PlayPanel.vue";
import PlaytestsPanel from "./PlaytestsPanel.vue";
import PublishPanel from "./PublishPanel.vue";
import DeleteEventDialog from "./DeleteEventDialog.vue";

const props = defineProps({ eventId: { type: String, required: true } });
const event = computed(() => findEvent(props.eventId));
// The game's colours: its printed cards, its phone game and its web page.
const colours = computed({
  get: () => gameTheme(event.value),
  set: (id) => (event.value.page = { ...(event.value.page || {}), theme: id }),
});
const ready = CHALLENGES.filter((c) => c.component);
const newType = ref(ready[0].id);
const tab = ref("stations");

// Stations whose tool has nothing to print, as their thumbnails find out.
const empty = reactive(new Set());
function onEmpty(st, isEmpty) {
  if (isEmpty) empty.add(st.id);
  else empty.delete(st.id);
  settingsSeen.value++;
}
// The message each station's puzzle gives (kept with the tool's settings),
// read again when its thumbnail redraws or the window comes back.
const settingsSeen = ref(0);
window.addEventListener("focus", () => settingsSeen.value++);
function messageOf(st) {
  try {
    return JSON.parse(localStorage.getItem(stationKey(event.value.id, st.id)) || "{}").message || "";
  } catch {
    return "";
  }
}
// Try the whole phone game here, before publishing (events/tryout.js).
const tryBusy = ref(false);
const tryStatus = ref("");
async function tryGame() {
  const ev = event.value;
  // Opened now, while the click still counts, so no pop-up blocker stops it.
  const win = window.open("about:blank", "_blank");
  tryBusy.value = true;
  try {
    ev.play ||= {};
    ev.play.id ||= Math.random().toString(36).slice(2, 10);
    const pageLang = ev.page?.lang || lang.value;
    const nameOf = (type) => challengeOf({ type })?.name[pageLang] || "";
    const sheets = [];
    if (ev.play.sheets !== false) {
      for (const [i, st] of ev.stations.entries()) {
        tryStatus.value = t("pub.copying", { n: i + 1, of: ev.stations.length });
        const component = challengeOf(st)?.component;
        sheets.push(component ? await captureSheets(component, stationKey(ev.id, st.id), ["puzzle"], {}, { cardTheme: gameTheme(ev), teamMark: ev.team || null }) : []);
      }
    }
    tryStatus.value = "…";
    const css = sheets.some((s) => s.length) ? await sheetStyles() : "";
    const url = await prepareTry(ev, { nameOf, sheets, css });
    if (win) win.location.href = url;
    else window.open(url, "_blank");
  } catch {
    win?.close();
  } finally {
    tryBusy.value = false;
    tryStatus.value = "";
  }
}
const flow = computed(() => (event.value ? (settingsSeen.value, checkFlow(event.value.stations, { empty, messageOf })) : []));
const problems = computed(() =>
  flow.value
    .flatMap((f, i) => f.issues.map((x) => ({ ...x, n: i + 1 })))
    .sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1)),
);
const label = (st) => st.title || challengeOf(st)?.name[lang.value] || "";

function add() {
  addStation(event.value, newType.value);
}
function remove(st, i) {
  if (confirm(t("ev.confirmRemove", { n: i + 1 }))) removeStation(event.value, st.id);
}
function share() {
  downloadJson(exportEvents([event.value.id]), exportFileName(event.value));
}
function copyEvent() {
  const copy = duplicateEvent(event.value.id, t("flow.copyName", { name: event.value.name }));
  if (copy) location.hash = `#/event/${copy.id}`;
}
const deleting = ref(false);
function removeEvent() {
  deleting.value = true;
}
const leave = () => (location.hash = "#/events");
function goTo(st) {
  tab.value = "stations";
  requestAnimationFrame(() => document.getElementById(`st-${st.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
}

// The answer as a lock code, by a chosen method.
const method = reactive({});
function codeFromAnswer(st) {
  const r = convert(st.answer, { method: method[st.id] || "keypad" });
  if (r.code) st.code = r.code;
}

// Trying a station's lock: dial it and see whether it opens.
const trying = reactive({}); // station id → what's dialled
function tryLock(st) {
  if (st.id in trying) delete trying[st.id];
  else trying[st.id] = "";
}
// Earlier stations whose lock this one could take over once their box is open.
const reusable = (i) => {
  const st = event.value.stations[i];
  const type = lockTypeOf(st);
  if (type === "none" || PHONE_LOCKS.has(type)) return [];
  return event.value.stations
    .slice(0, i)
    .map((x, k) => ({ id: x.id, n: k + 1, type: lockTypeOf(x) }))
    .filter((x) => x.type === type);
};
const opened = (st) => st.id in trying && !!st.code && sameCode(trying[st.id], st.code, lockTypeOf(st));

// Dragging stations into a new order.
const dragFrom = ref(-1);
const dragOver = ref(-1);
function drop(i) {
  if (dragFrom.value >= 0) moveStationTo(event.value, dragFrom.value, i);
  dragFrom.value = dragOver.value = -1;
}
// Teams on different routes: the other teams' games, in order.
const teamGames = computed(() =>
  event.value?.team ? allEvents.filter((e) => e.team?.group === event.value.team.group).sort((a, b) => a.team.k - b.team.k) : [],
);
</script>

<template>
  <main class="event-page">
    <p v-if="!event" class="none">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
    <template v-else>
      <input type="text" dir="auto" v-model="event.name" class="name" :aria-label="t('ev.name')" />
      <nav v-if="event.team" class="teams" :aria-label="t('ev.teams')">
        <span>{{ t("ev.teams") }}:</span>
        <a
          v-for="x in teamGames"
          :key="x.id"
          :href="`#/event/${x.id}`"
          :class="{ here: x.id === event.id }"
          :style="{ '--team': x.team.colour }"
          ><span aria-hidden="true">{{ x.team.mark }}</span> {{ x.team.name }}</a
        >
        <a class="all" :href="`#/teams/${event.team.group}/print/hide`">🗺 {{ t("ev.teamsHide") }}</a>
        <a class="all" :href="`#/teams/${event.team.group}/print/cards`">🖨 {{ t("ev.teamsCards") }}</a>
        <small class="hint">{{ t("ev.teamsHint") }}</small>
      </nav>

      <!-- The game at a glance: each station, its code and what it opens. -->
      <section v-if="event.stations.length" class="flow" :aria-label="t('flow.heading')">
        <div class="chain">
          <template v-for="(st, i) in event.stations" :key="st.id">
            <button
              class="step"
              :class="flow[i]?.status"
              @click="goTo(st)"
              :title="flow[i]?.issues.map((x) => t('problem.' + x.code, x)).join('\n')"
            >
              <span class="no">{{ i + 1 }}</span>
              <span class="what">
                <span class="title">{{ st.icon || challengeOf(st)?.icon }} {{ label(st) }}</span>
                <span v-if="st.code" class="code">{{ st.code }}</span>
                <span v-else-if="st.answer" class="answer">{{ st.answer }}</span>
              </span>
            </button>
            <span class="link">
              <span class="arrow">{{ lang === "he" ? "←" : "→" }}</span>
              <span v-if="st.opens" class="opens">{{ st.opens }}</span>
            </span>
          </template>
          <span class="step end">🏁</span>
        </div>
        <ul v-if="problems.length" class="problems">
          <li v-for="(p, j) in problems" :key="j" :class="p.level">
            <b>{{ t("ev.station", { n: p.n }) }}:</b> {{ t("problem." + p.code, p) }}
          </li>
        </ul>
        <p v-else class="all-good">✓ {{ t("flow.allGood") }}</p>
        <div class="try-row">
          <button class="primary" :disabled="tryBusy" @click="tryGame">{{ tryBusy ? tryStatus || "…" : "▶ " + t("flow.tryGame") }}</button>
          <span class="hint">{{ t("flow.tryGameHint") }}</span>
        </div>
      </section>

      <nav class="tabs" role="tablist">
        <button
          v-for="k in ['stations', 'print', 'web', 'share']"
          :key="k"
          role="tab"
          :aria-selected="tab === k"
          :class="{ active: tab === k }"
          @click="tab = k"
        >
          {{ t(`flow.tab.${k}`) }}
          <span v-if="k === 'stations'" class="count">{{ event.stations.length }}</span>
        </button>
      </nav>

      <section v-show="tab === 'stations'">
        <p v-if="!event.stations.length" class="none">{{ t("ev.noStations") }}</p>
        <ol class="stations">
          <li
            v-for="(st, i) in event.stations"
            :id="`st-${st.id}`"
            :key="st.id"
            class="station"
            :class="[flow[i]?.status, { 'drag-over': dragOver === i && dragFrom !== i }]"
            @dragover.prevent="dragOver = i"
            @drop.prevent="drop(i)"
          >
            <div class="card">
              <span
                class="handle"
                draggable="true"
                :title="t('flow.drag')"
                @dragstart="dragFrom = i"
                @dragend="dragFrom = dragOver = -1"
              >⋮⋮</span>
              <a :href="`#/event/${event.id}/station/${st.id}`" class="thumb-link" :title="t('ev.edit')">
                <StationThumb
                  v-if="challengeOf(st)?.component"
                  :component="challengeOf(st).component"
                  :settings-key="stationKey(event.id, st.id)"
                  :theme="gameTheme(event)"
                  @empty="onEmpty(st, $event)"
                />
              </a>
              <div class="main">
                <div class="head">
                  <span class="no">{{ i + 1 }}</span>
                  <input class="icon-in" type="text" v-model="st.icon" :placeholder="challengeOf(st)?.icon" :aria-label="t('gp.stIcon')" />
                  <input class="title-in" type="text" dir="auto" v-model="st.title" :placeholder="challengeOf(st)?.name[lang]" :aria-label="t('ev.title')" />
                  <span class="tools">
                    <a class="edit" :href="`#/event/${event.id}/station/${st.id}`">✎ {{ t("ev.edit") }}</a>
                    <button @click="duplicateStation(event, i)" :title="t('flow.duplicate')">📑</button>
                    <button @click="moveStation(event, i, -1)" :disabled="i === 0" :title="t('ev.moveUp')">↑</button>
                    <button @click="moveStation(event, i, 1)" :disabled="i === event.stations.length - 1" :title="t('ev.moveDown')">↓</button>
                    <button @click="remove(st, i)" :title="t('ev.remove')">✕</button>
                  </span>
                </div>
                <div class="kind">{{ challengeOf(st)?.icon }} {{ challengeOf(st)?.name[lang] }}</div>
                <p v-if="keysIn(event.stations, st).length" class="keys-here">{{ t("lock.keysHere", { list: keysIn(event.stations, st).join(", ") }) }}</p>
                <div class="fields">
                  <label><span>{{ t("ev.location") }}</span><input type="text" dir="auto" v-model="st.location" :placeholder="t('ev.locationPlaceholder')" /></label>
                  <label><span>{{ t("ev.opens") }}</span><input type="text" dir="auto" v-model="st.opens" :placeholder="t('ev.opensPlaceholder')" /></label>
                </div>
                <label class="night-toggle" :title="t('ev.nightHint')">
                  <input type="checkbox" v-model="st.night" /> 🌙 {{ t("ev.night") }}
                </label>
                <details class="card-places" :open="!!st.cardPlaces">
                  <summary>📍 {{ t("ev.cardPlaces") }}</summary>
                  <textarea dir="auto" rows="3" v-model="st.cardPlaces" :placeholder="t('ev.cardPlacesPh')" />
                  <p class="hint">{{ t("ev.cardPlacesHint") }}</p>
                </details>
                <details class="gm">
                  <summary>
                    🔑 {{ t("flow.gm") }}
                    <span v-if="st.answer || st.code" class="peek">{{ [st.answer, st.code].filter(Boolean).join(" · ") }}</span>
                  </summary>
                  <div class="lock-row">
                    <div class="lock-fields">
                      <div class="fields">
                        <label>
                          <span>{{ t("lock.label") }}</span>
                          <select :value="lockTypeOf(st)" @change="st.lockType = $event.target.value">
                            <option v-for="k in LOCK_TYPES" :key="k" :value="k">{{ t(`lock.type.${k}`) }}</option>
                          </select>
                        </label>
                        <label v-if="lockTypeOf(st) === 'key'">
                          <span>{{ t("lock.keyAt") }}</span>
                          <select v-model="st.keyAt">
                            <option value="">{{ t("lock.keyAtNone") }}</option>
                            <option v-for="(x, k) in event.stations.slice(0, i)" :key="x.id" :value="x.id">
                              {{ t("lock.keyAtStation", { n: k + 1, title: x.title }) }}
                            </option>
                          </select>
                        </label>
                        <label v-if="reusable(i).length || st.lockFrom">
                          <span>{{ t("lock.from") }}</span>
                          <select v-model="st.lockFrom">
                            <option value="">{{ t("lock.fromNew") }}</option>
                            <option v-for="r in reusable(i)" :key="r.id" :value="r.id">{{ t("lock.fromStation", { n: r.n }) }}</option>
                          </select>
                        </label>
                        <label v-if="HAS_CODE.has(lockTypeOf(st))">
                          <span>{{ t(lockTypeOf(st) === "directions" ? "lock.moves" : lockTypeOf(st) === "compass" ? "lock.compassCount" : "flow.lockDigits") }}</span>
                          <input type="number" min="1" max="16" v-model="st.lockDigits" :placeholder="t('flow.any')" />
                        </label>
                      </div>
                      <div class="fields">
                        <label><span>{{ t("gp.stAnswer") }}</span><input type="text" dir="auto" v-model="st.answer" :placeholder="t('flow.answerPh')" /></label>
                        <label v-if="lockTypeOf(st) === 'gps'">
                          <span>{{ t("gps.backup") }}</span>
                          <input type="text" dir="auto" v-model="st.code" :placeholder="t('gps.backupPh')" />
                        </label>
                        <label v-else-if="lockTypeOf(st) !== 'key'">
                          <span>{{ t("gp.stCode") }}</span>
                          <input type="text" dir="ltr" class="mono" v-model="st.code" :placeholder="lockTypeOf(st) === 'directions' ? 'U D L R / ↑ ↓ ← →' : lockTypeOf(st) === 'compass' ? 'N SE W NE' : ''" />
                        </label>
                      </div>
                    </div>
                    <div v-if="lockTypeOf(st) !== 'none' && !PHONE_LOCKS.has(lockTypeOf(st))" class="lock-preview">
                      <LockSim
                        :type="lockTypeOf(st)"
                        :length="st.lockDigits"
                        :model-value="st.id in trying ? trying[st.id] : st.code || ''"
                        @update:model-value="trying[st.id] = $event"
                        :readonly="!(st.id in trying)"
                        :open="st.id in trying ? opened(st) : true"
                        :size="0.62"
                      />
                      <button v-if="HAS_CODE.has(lockTypeOf(st))" class="try" @click="tryLock(st)">
                        {{ st.id in trying ? t("lock.showCode") : t("lock.try") }}
                      </button>
                    </div>
                  </div>
                  <p v-if="lockTypeOf(st) === 'key'" class="compass-note">{{ t("lock.keyAtHint") }}</p>
                  <GpsPlace v-if="lockTypeOf(st) === 'gps'" :station="st" />
                  <p v-if="lockTypeOf(st) === 'compass'" class="compass-note">
                    <span v-if="st.code" class="arrows" dir="ltr">{{ symbols(st.code, "compass").join(" ") }}</span>
                    {{ t("lock.compassHow") }}
                  </p>
                  <div v-if="!PHONE_LOCKS.has(lockTypeOf(st)) && lockTypeOf(st) !== 'key'" class="from-answer">
                    <span>{{ t("flow.fromAnswer") }}</span>
                    <select :value="method[st.id] || 'keypad'" @change="method[st.id] = $event.target.value" :aria-label="t('lc.method')">
                      <option v-for="m in METHODS" :key="m" :value="m">{{ t(`lc.m.${m}`) }}</option>
                    </select>
                    <button @click="codeFromAnswer(st)" :disabled="!st.answer">⚿ {{ t("flow.makeCode") }}</button>
                  </div>
                  <label><span>{{ t("gp.stHints") }}</span><textarea dir="auto" rows="2" v-model="st.hints" /></label>
                </details>
              </div>
            </div>
          </li>
        </ol>

        <div class="add">
          <label for="ev-type" class="add-label">{{ t("ev.add") }}</label>
          <div class="add-row">
            <select id="ev-type" v-model="newType">
              <option v-for="c in ready" :key="c.id" :value="c.id">{{ c.icon }} {{ c.name[lang] }}</option>
            </select>
            <button class="primary" @click="add">{{ t("ev.addButton") }}</button>
          </div>
          <p class="hint">{{ t("ev.addHint") }}</p>
        </div>
      </section>

      <section v-show="tab === 'print'" class="pane">
        <div class="colours">
          <span>🎨 {{ t("ev.colours") }}</span>
          <button
            v-for="(th, id) in THEMES"
            :key="id"
            type="button"
            class="swatch"
            :class="{ on: colours === id }"
            :title="th[lang]"
            :aria-label="th[lang]"
            :aria-pressed="colours === id"
            :style="{ background: `linear-gradient(135deg, ${th.swatch[0]} 50%, ${th.swatch[1]} 50%)` }"
            @click="colours = id"
          />
          <b>{{ THEMES[colours]?.[lang] }}</b>
        </div>
        <p class="hint">{{ t("ev.coloursHint") }}</p>
        <p class="hint">{{ t("ev.printHint") }}</p>
        <label class="check"><input type="checkbox" v-model="event.stationTags" /> {{ t("ev.stationTags") }}</label>
        <label class="check"><input type="checkbox" v-model="event.placeNotes" /> {{ t("ev.placeNotes") }}</label>
        <div class="row">
          <a class="button primary" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/players`">🖨 {{ t("ev.printPlayers") }}</a>
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/gm`">🖨 {{ t("ev.printGm") }}</a>
        </div>
        <div class="row">
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/day`">📋 {{ t("ev.printDay") }}</a>
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/labels`">🏷️ {{ t("ev.printLabels") }}</a>
        </div>
        <h3 class="extras-head">{{ t("ev.extras") }}</h3>
        <p class="hint">{{ t("ev.extrasHint") }}</p>
        <div class="row">
          <label class="story-pick">
            {{ t("ev.story") }}
            <select v-model="event.story">
              <option :value="undefined">{{ t("ev.storyOff") }}</option>
              <option v-for="st in STORIES" :key="st.id" :value="st.id">{{ st.icon }} {{ st[event.page?.lang === "en" ? "en" : "he"].title }}</option>
            </select>
          </label>
          <a class="button" :class="{ disabled: !event.story }" :href="`#/event/${event.id}/print/story`">📖 {{ t("ev.storyCard") }}</a>
          <a class="button" :href="`#/event/${event.id}/print/certificate`">🏆 {{ t("ev.certificate") }}</a>
        </div>
        <p v-if="event.story" class="hint">{{ t("ev.storyIntro") }}</p>
        <p class="hint">{{ t("ev.printMoreHint") }}</p>
        <div class="row all">
          <a class="button primary" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/all`">🖨 {{ t("ev.printAll") }}</a>
          <span class="hint">{{ t("ev.printAllHint") }}</span>
        </div>
      </section>

      <section v-show="tab === 'web'" class="pane">
        <PublishPanel :event="event" />
        <PlayPanel :event="event" />
        <PlaytestsPanel :event="event" />
        <div class="web-page">
          <h3>🌐 {{ t("gp.nav") }}</h3>
          <p class="hint">{{ t("gp.openHint") }}</p>
          <div><a class="button" :href="`#/event/${event.id}/page`">{{ t("gp.open") }}</a></div>
        </div>
      </section>

      <section v-show="tab === 'share'" class="pane">
        <p class="hint">{{ t("ev.shareEventHint") }}</p>
        <div class="row">
          <button @click="share">💾 {{ t("ev.shareButton") }}</button>
          <button @click="copyEvent">📑 {{ t("flow.duplicateEvent") }}</button>
        </div>
        <button class="delete-event" @click="removeEvent">{{ t("ev.delete") }}</button>
        <DeleteEventDialog v-if="deleting" :event="event" @close="deleting = false" @done="leave" />
      </section>
    </template>
  </main>
</template>

<style scoped>
.teams {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  margin: 4px 0 12px;
  font-size: 14px;
}
.teams a {
  padding: 3px 12px;
  border-radius: 999px;
  border: 2px solid var(--team);
  color: var(--team);
  font-weight: 700;
  text-decoration: none;
}
.teams a.all {
  border: 1px solid var(--border);
  color: var(--rock);
  font-weight: 600;
}
.teams a.here {
  background: var(--team);
  color: #fff;
}
.teams small {
  flex-basis: 100%;
}
.night-toggle {
  display: inline-flex;
  flex-direction: row;
  color: inherit;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  margin: 4px 0;
}
.event-page {
  max-width: 940px;
  margin: 0 auto;
  padding: 24px 24px 60px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.name {
  font-size: 24px;
  font-weight: 700;
  background: transparent;
  border-color: transparent;
  padding: 4px 8px;
  margin-inline-start: -8px;
}
.name:hover,
.name:focus {
  background: var(--bg-field);
  border-color: var(--border);
}
.none,
.hint {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
}

/* The flow strip */
.flow {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 14px;
}
.chain {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.step {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px 6px 8px;
  border-radius: 10px;
  border: 1.5px solid var(--border);
  background: var(--bg-card);
  color: var(--rock);
  text-align: start;
  max-width: 190px;
}
.step .no {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: var(--ok);
}
.step.warn {
  border-color: var(--warn);
}
.step.warn .no {
  background: var(--warn);
}
.step.error {
  border-color: var(--err);
}
.step.error .no {
  background: var(--err);
}
.step.end {
  font-size: 20px;
  border-style: dashed;
}
.step .what {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.step .title {
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.step .code,
.mono {
  font-family: ui-monospace, Menlo, monospace;
  letter-spacing: 0.06em;
}
.step .code {
  direction: ltr;
  unicode-bidi: isolate;
  color: var(--copper);
  font-weight: 700;
  font-size: 13px;
}
.step .answer {
  color: var(--muted);
  font-size: 12px;
}
.link {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: var(--muted);
  font-size: 11px;
  max-width: 110px;
  text-align: center;
  line-height: 1.2;
}
.link .arrow {
  font-size: 16px;
}
.problems {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.problems .error {
  color: var(--err);
}
.problems .warn {
  color: var(--warn);
}
.all-good {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--ok);
}

/* Tabs */
.tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border);
}
.tabs button {
  border: none;
  background: none;
  border-bottom: 3px solid transparent;
  border-radius: 0;
  padding: 8px 14px;
  font-weight: 600;
  color: var(--muted);
}
.tabs button.active {
  color: var(--rock);
  border-bottom-color: var(--copper);
}
.tabs .count {
  font-size: 11px;
  background: var(--tint);
  border-radius: 99px;
  padding: 1px 7px;
  margin-inline-start: 4px;
}
.pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Station cards */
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
  border-inline-start: 4px solid var(--ok);
  border-radius: 10px;
  padding: 12px 14px;
  transition: box-shadow 0.15s;
}
.station.warn {
  border-inline-start-color: var(--warn);
}
.station.error {
  border-inline-start-color: var(--err);
}
.station.drag-over {
  box-shadow: 0 0 0 2px var(--copper);
}
.card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.handle {
  cursor: grab;
  color: var(--muted);
  user-select: none;
  padding-top: 4px;
  letter-spacing: -2px;
}
.thumb-link {
  flex: none;
  text-decoration: none;
}
.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.head .no {
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 13px;
}
.icon-in {
  width: 46px;
  text-align: center;
  padding-inline: 4px;
}
.title-in {
  flex: 1;
  min-width: 0;
  font-weight: 700;
}
.kind {
  font-size: 12px;
  color: var(--muted);
}
.tools {
  display: flex;
  align-items: center;
  gap: 4px;
}
.tools button {
  padding: 3px 9px;
}
.edit {
  color: var(--copper);
  font-weight: 600;
  text-decoration: none;
  margin-inline-end: 6px;
  white-space: nowrap;
}
.fields {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.fields.three {
  grid-template-columns: 2fr 2fr 1fr;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--muted);
  margin: 0;
}
.gm {
  border-top: 1px dashed var(--border);
  padding-top: 8px;
}
.gm summary {
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}
.gm .peek {
  color: var(--muted);
  font-weight: 400;
  margin-inline-start: 8px;
}
.gm[open] {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lock-row {
  display: flex;
  gap: 14px;
  align-items: center;
}
.lock-fields {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lock-preview {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.try {
  font-size: 12px;
  padding: 3px 10px;
}
.from-answer {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
}
.from-answer select {
  flex: 1;
  font-size: 13px;
}
.add-label {
  font-size: 14px;
  font-weight: 600;
  color: inherit;
}
.add-row,
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.colours {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.colours .swatch {
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 50%;
  border: 2px solid var(--border);
  cursor: pointer;
}
.colours .swatch.on {
  border-color: var(--ink-primary, #000);
  box-shadow: 0 0 0 2px var(--bg-card, #fff) inset;
}
.extras-head {
  margin: 18px 0 4px;
  font-size: 15px;
}
.story-pick {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.row.all {
  align-items: center;
  margin-top: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}
.row.all .hint {
  flex: 1;
  min-width: 220px;
  margin: 0;
}
.add-row select {
  flex: 1;
}
.check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: inherit;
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
.web-page {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 16px;
}
.web-page h3 {
  font-size: 18px;
  margin: 0;
}
.delete-event {
  align-self: flex-start;
  color: #a33;
  margin-top: 20px;
}
.card-places {
  margin-top: 6px;
  font-size: 13px;
}
.card-places summary {
  cursor: pointer;
  color: var(--muted);
}
.card-places textarea {
  width: 100%;
  margin-top: 4px;
}
.card-places .hint {
  margin: 2px 0 0;
}
.keys-here {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--rock);
}
.compass-note {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.5;
}
.compass-note .arrows {
  font-size: 20px;
  color: var(--rock);
  margin-inline-end: 8px;
  letter-spacing: 2px;
}
.try-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 12px;
}
.try-row .hint {
  font-size: 13px;
  color: var(--muted);
}
/* On a phone: the station's picture above its fields, the tools on their
   own line, and one field to a row, so nothing runs off the screen. */
@media (max-width: 560px) {
  .card {
    flex-wrap: wrap;
  }
  .handle {
    display: none;
  }
  .main {
    flex-basis: 100%;
  }
  .head {
    flex-wrap: wrap;
  }
  .head .title-in {
    flex: 1 1 140px;
    min-width: 0;
  }
  .head .tools {
    flex-basis: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .fields,
  .fields.three {
    grid-template-columns: 1fr;
  }
  .name {
    max-width: 100%;
    min-width: 0;
  }
}
</style>
