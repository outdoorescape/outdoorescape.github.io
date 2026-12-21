<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { CHALLENGES } from "./challenges.js";
import { FILTERS, SORTS, counts, emptyFilter, filterList, isFiltered, readFilter, sortList } from "./challengeFilter.js";
import { lang, LANGS, t } from "./i18n.js";
import "./events/messages.js";
import EventsHome from "./events/EventsHome.vue";
import EventPage from "./events/EventPage.vue";
import StationView from "./events/StationView.vue";
import EventPrint from "./events/EventPrint.vue";
import TeamsPrint from "./events/TeamsPrint.vue";
import ExtraPrint from "./events/ExtraPrint.vue";
import GamePage from "./events/GamePage.vue";
import PlaytestImport from "./events/PlaytestImport.vue";
import "./events/playtestMessages.js";
import EventQr from "./events/EventQr.vue";
import PublishSetup from "./publish/PublishSetup.vue";
import { SITE as GAMES_SITE } from "./publish/github.js";
import "./events/publishMessages.js";
import "./events/pageMessages.js";
import "./events/playMessages.js";
import { challengeOf, findEvent } from "./events/events.js";
import { imposeOn } from "./print/impose.js";
import { brandOn } from "./print/brand.js";
import { desertCards } from "./print/cardStyle.js";
import { bwPreview, bwProblems, readCardColours } from "./print/bwCheck.js";
import ImposePreview from "./components/ImposePreview.vue";
import ToastHost from "./components/ToastHost.vue";
import { CalendarDays, ChevronDown, House, LayoutGrid, Menu, Printer, X } from "lucide-vue-next";
import { theme, THEMES } from "./theme.js";
import { buildInfo } from "./build.js";

// The colour theme menu in the top bar.
const build = computed(() => buildInfo(lang.value));
const themeMenu = ref(null);
const swatchStyle = (info) => ({ background: `linear-gradient(135deg, ${info.swatch[0]} 50%, ${info.swatch[1]} 50%)` });
function pickTheme(id) {
  theme.value = id;
  themeMenu.value.open = false;
}
// The print options menu beside it: how pages are laid out and dressed.
const printMenu = ref(null);
// Coloured cards on a black-and-white printer: what would fade, read from a
// card on the page whenever the menu opens (null: no coloured card to read).
const bwFaint = ref(null);
function checkBw() {
  if (!printMenu.value?.open) return;
  const colours = desertCards.value ? readCardColours() : null;
  bwFaint.value = colours ? bwProblems(colours) : null;
}
watch([theme, desertCards], () => setTimeout(checkBw, 50));
const closeThemeMenu = (e) => {
  if (themeMenu.value?.open && !themeMenu.value.contains(e.target)) themeMenu.value.open = false;
  if (printMenu.value?.open && !printMenu.value.contains(e.target)) printMenu.value.open = false;
};
document.addEventListener("click", closeThemeMenu);
onBeforeUnmount(() => document.removeEventListener("click", closeThemeMenu));

// Hash routing: studio.html is the hub, studio.html#/<id> opens a challenge.
const route = ref(location.hash.replace(/^#\/?/, ""));
const onHash = () => (route.value = location.hash.replace(/^#\/?/, ""));
window.addEventListener("hashchange", onHash);
onBeforeUnmount(() => window.removeEventListener("hashchange", onHash));

const current = computed(() => CHALLENGES.find((c) => c.id === route.value && c.component) || null);

// Event pages: #/events, #/event/<id>, #/event/<id>/station/<sid>, #/event/<id>/print/<players|gm|labels|day|all>,
// #/event/<id>/page (the game's web pages)
const eventRoute = computed(() => {
  if (route.value === "events") return { view: "list" };
  // A playtest's summary, sent from the phone at the end of the game.
  const pt = route.value.match(/^playtest\/([\w-]+)$/);
  if (pt) return { view: "playtest", data: pt[1] };
  const setup = route.value.match(/^publishing(?:\/([^/]+))?$/);
  if (setup) return { view: "publishing", backTo: setup[1] || "" };
  // All the teams' games of a group together: the hiding sheet, or the cards by place.
  const teams = route.value.match(/^teams\/([\w-]+)\/print\/(hide|cards)$/);
  if (teams) return { view: "teams", group: teams[1], kind: teams[2] };
  // A game's story card and certificate.
  const extra = route.value.match(/^event\/([^/]+)\/print\/(certificate|story)$/);
  if (extra) return { view: "extra", eventId: extra[1], kind: extra[2] };
  const page = route.value.match(/^event\/([^/]+)\/(page|qr)$/);
  if (page) return { view: page[2], eventId: page[1] };
  const m = route.value.match(/^event\/([^/]+)(?:\/(station|print)\/([^/]+))?$/);
  if (!m) return null;
  if (!m[2]) return { view: "event", eventId: m[1] };
  if (m[2] === "station") return { view: "station", eventId: m[1], stationId: m[3] };
  return { view: "print", eventId: m[1], kind: ["gm", "labels", "day", "all"].includes(m[3]) ? m[3] : "players" };
});
// The breadcrumb after the studio's name.
const crumbs = computed(() => {
  const r = eventRoute.value;
  if (current.value) return [{ label: current.value.name[lang.value] }];
  if (!r) return [];
  const list = [{ label: t("ev.nav"), href: r.view === "list" ? null : "#/events" }];
  const event = r.eventId ? findEvent(r.eventId) : null;
  if (event) list.push({ label: event.name, href: r.view === "event" ? null : `#/event/${event.id}` });
  if (event && r.view === "station") {
    const i = event.stations.findIndex((s) => s.id === r.stationId);
    if (i >= 0) list.push({ label: `${t("ev.station", { n: i + 1 })} · ${challengeOf(event.stations[i])?.name[lang.value] || ""}` });
  }
  if (r.view === "teams") list.push({ label: t(r.kind === "hide" ? "ev.teamsHide" : "ev.teamsCards") });
  if (r.view === "publishing") list.push({ label: t("pub.setupHeading") });
  if (r.view === "playtest") list.push({ label: t("pt.nav") });
  if (event && r.view === "page") list.push({ label: t("gp.nav") });
  if (event && r.view === "qr") list.push({ label: t("play.qr") });
  if (event && r.view === "extra") list.push({ label: t(r.kind === "certificate" ? "ev.certificate" : "ev.storyCard") });
  if (event && r.view === "print") list.push({ label: t({ gm: "ev.printGm", labels: "ev.printLabels", day: "ev.printDay" }[r.kind] || "ev.printPlayers") });
  return list;
});
const ready = CHALLENGES.filter((c) => c.component);
const planned = CHALLENGES.filter((c) => !c.component);

// The hub's filters and order, remembered between visits.
const FILTER_KEY = "outdoorescape.hub.filter";
const SORT_KEY = "outdoorescape.hub.sort";
const filter = reactive(emptyFilter());
try {
  Object.assign(filter, readFilter(JSON.parse(localStorage.getItem(FILTER_KEY))));
} catch {
  // start unfiltered
}
const sort = ref(SORTS.includes(localStorage.getItem(SORT_KEY)) ? localStorage.getItem(SORT_KEY) : "studio");
watch(filter, () => localStorage.setItem(FILTER_KEY, JSON.stringify(filter)), { deep: true });
watch(sort, (v) => localStorage.setItem(SORT_KEY, v));
const shown = computed(() => sortList(filterList(ready, filter), sort.value, lang.value));
const optionCounts = computed(() => counts(ready, filter));
const filtered = computed(() => isFiltered(filter));
const clearFilter = () => Object.assign(filter, emptyFilter());
const toggle = (key, v) => {
  const list = filter[key];
  filter[key] = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
};

// The challenge menu: a button in the top bar opens the list. On narrow
// screens the bar's items fold into one menu (☰), closed again by moving on.
const menuOpen = ref(false);
const menu = ref(null);
const navOpen = ref(false);
const bar = ref(null);
const onDocClick = (e) => {
  if (menuOpen.value && menu.value && !menu.value.contains(e.target)) menuOpen.value = false;
  if (navOpen.value && bar.value && !bar.value.contains(e.target)) navOpen.value = false;
};
const onKey = (e) => {
  if (e.key === "Escape") menuOpen.value = navOpen.value = false;
};
document.addEventListener("click", onDocClick);
document.addEventListener("keydown", onKey);
window.addEventListener("hashchange", () => (menuOpen.value = navOpen.value = false));
onBeforeUnmount(() => {
  document.removeEventListener("click", onDocClick);
  document.removeEventListener("keydown", onKey);
});
</script>

<template>
  <header class="topbar" ref="bar">
    <a class="home" href="./index.html" :title="t('nav.home')"><House :size="15" aria-hidden="true" /><span class="home-name">Outdoor Escape</span></a>
    <a class="brand" href="#/">{{ t("app.title") }}</a>
    <nav class="crumbs" :class="{ none: !crumbs.length }">
      <template v-for="(c, i) in crumbs" :key="i">
        <span class="sep">{{ lang === "he" ? "‹" : "›" }}</span>
        <a v-if="c.href" :href="c.href" class="link">{{ c.label }}</a>
        <span v-else class="here">{{ c.label }}</span>
      </template>
    </nav>
    <button class="burger" :aria-expanded="navOpen" :aria-label="t('nav.menu')" :title="t('nav.menu')" @click="navOpen = !navOpen">
      <component :is="navOpen ? X : Menu" :size="20" aria-hidden="true" />
    </button>
    <div class="bar-items" :class="{ open: navOpen }">
    <details class="print-opts" ref="printMenu" @toggle="checkBw">
      <summary><Printer :size="16" aria-hidden="true" />{{ t("nav.print") }}<ChevronDown :size="14" class="caret" aria-hidden="true" /></summary>
      <div class="print-list">
        <label class="impose" :title="t('nav.imposeHint')">
          <input type="checkbox" v-model="imposeOn" /> {{ t("nav.impose") }}
        </label>
        <label class="impose" :title="t('nav.brandHint')">
          <input type="checkbox" v-model="brandOn" /> {{ t("nav.brand") }}
        </label>
        <label class="impose" :title="t('nav.cardsHint')">
          <input type="checkbox" v-model="desertCards" /> {{ t("nav.cards") }}
        </label>
        <label class="impose" :title="t('nav.bwHint')">
          <input type="checkbox" v-model="bwPreview" /> {{ t("nav.bw") }}
        </label>
        <div v-if="bwFaint" class="bw-note" :class="{ bad: bwFaint.length }">
          <template v-if="!bwFaint.length">✓ {{ t("nav.bwOk") }}</template>
          <template v-else>
            <b>⚠️ {{ t("nav.bwBad") }}</b>
            <span v-for="p in bwFaint" :key="p">· {{ t(`nav.bwFaint.${p}`) }}</span>
            <span>{{ t("nav.bwTip") }}</span>
          </template>
        </div>
      </div>
    </details>
    <a class="events-btn" href="#/events" :class="{ active: eventRoute }"><CalendarDays :size="16" aria-hidden="true" />{{ t("ev.nav") }}</a>
    <div class="menu" ref="menu">
      <button class="menu-btn" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
        <LayoutGrid :size="16" aria-hidden="true" />{{ t("nav.all") }}<ChevronDown :size="14" class="caret" aria-hidden="true" />
      </button>
      <div v-if="menuOpen" class="menu-list" role="menu">
        <a
          v-for="c in ready"
          :key="c.id"
          :href="`#/${c.id}`"
          role="menuitem"
          :class="{ active: current?.id === c.id }"
        >
          <span class="icon">{{ c.icon }}</span>{{ c.name[lang] }}
        </a>
      </div>
    </div>
    <details class="themes" ref="themeMenu">
      <summary :title="t('nav.theme')" :aria-label="t('nav.theme')">
        <span class="swatch" :style="swatchStyle(THEMES[theme])" />
      </summary>
      <div class="theme-list" role="menu">
        <button
          v-for="(info, id) in THEMES"
          :key="id"
          role="menuitemradio"
          :aria-checked="theme === id"
          :class="{ active: theme === id }"
          @click="pickTheme(id)"
        >
          <span class="swatch" :style="swatchStyle(info)" />{{ info[lang] }}
        </button>
      </div>
    </details>
    <div class="lang">
      <button
        v-for="(info, code) in LANGS"
        :key="code"
        :class="{ active: lang === code }"
        @click="lang = code"
      >{{ info.name }}</button>
    </div>
    </div>
  </header>

  <component v-if="current" :is="current.component" />
  <EventsHome v-else-if="eventRoute?.view === 'list'" />
  <EventPage v-else-if="eventRoute?.view === 'event'" :event-id="eventRoute.eventId" />
  <StationView
    v-else-if="eventRoute?.view === 'station'"
    :key="eventRoute.stationId"
    :event-id="eventRoute.eventId"
    :station-id="eventRoute.stationId"
  />
  <GamePage v-else-if="eventRoute?.view === 'page'" :event-id="eventRoute.eventId" />
  <PlaytestImport v-else-if="eventRoute?.view === 'playtest'" :data="eventRoute.data" />
  <EventQr v-else-if="eventRoute?.view === 'qr'" :event-id="eventRoute.eventId" />
  <PublishSetup v-else-if="eventRoute?.view === 'publishing'" :back-to="eventRoute.backTo" />
  <TeamsPrint v-else-if="eventRoute?.view === 'teams'" :key="eventRoute.kind" :group="eventRoute.group" :kind="eventRoute.kind" />
  <ExtraPrint v-else-if="eventRoute?.view === 'extra'" :key="`x-${eventRoute.kind}`" :event-id="eventRoute.eventId" :kind="eventRoute.kind" />
  <EventPrint v-else-if="eventRoute?.view === 'print'" :key="eventRoute.kind" :event-id="eventRoute.eventId" :kind="eventRoute.kind" />

  <main v-else class="hub">
    <h1>{{ t("hub.heading") }}</h1>
    <p class="lead">{{ t("hub.lead") }}</p>

    <a class="events-banner" href="#/events">
      <strong>{{ t("ev.heading") }} {{ lang === "he" ? "←" : "→" }}</strong>
      <span>{{ t("ev.lead") }}</span>
    </a>

    <div class="filters">
      <div class="filter-top">
        <input v-model="filter.q" type="search" class="search" :placeholder="t('hub.f.search')" :aria-label="t('hub.f.search')" />
        <label class="sort">
          {{ t("hub.f.sort") }}
          <select v-model="sort">
            <option v-for="o in SORTS" :key="o" :value="o">{{ t(`hub.f.sort.${o}`) }}</option>
          </select>
        </label>
      </div>
      <div v-for="(values, key) in FILTERS" :key="key" class="filter" role="group" :aria-label="t(`hub.f.${key}`)">
        <span class="filter-name">{{ t(`hub.f.${key}`) }}</span>
        <button :class="{ on: !filter[key].length }" :aria-pressed="!filter[key].length" @click="filter[key] = []">{{ t("hub.f.any") }}</button>
        <button
          v-for="v in values"
          :key="v"
          :class="{ on: filter[key].includes(v) }"
          :aria-pressed="filter[key].includes(v)"
          :disabled="!optionCounts[key][v] && !filter[key].includes(v)"
          @click="toggle(key, v)"
        >
          {{ t(`hub.f.${key}.${v}`) }} <span class="n">{{ optionCounts[key][v] }}</span>
        </button>
      </div>
      <p class="filter-count">
        {{ t("hub.f.count", { n: shown.length, of: ready.length }) }}
        <span v-if="filtered" class="hint">· {{ t("hub.f.several") }}</span>
        <button v-if="filtered" class="link" @click="clearFilter">{{ t("hub.f.clear") }}</button>
      </p>
    </div>

    <section class="cards">
      <a v-for="c in shown" :key="c.id" class="card" :href="`#/${c.id}`">
        <span class="card-top">
          <span class="icon">{{ c.icon }}</span>
          <span class="kinds">{{ c.kind.map((k) => t(`hub.f.kind.${k}`)).join(" · ") }}</span>
        </span>
        <strong>{{ c.name[lang] }}</strong>
        <span>{{ c.desc[lang] }}</span>
        <span class="tags">
          <span class="tag level" :title="t('hub.f.level')">{{ t(`hub.f.level.${c.level}`) }}</span>
          <span v-for="g in c.gives" :key="g" class="tag">{{ t(`hub.f.gives.${g}`) }}</span>
          <span v-if="c.prep !== 'print'" class="tag prep">{{ t(`hub.f.prep.${c.prep}`) }}</span>
        </span>
      </a>
    </section>
    <p v-if="!shown.length" class="none">{{ t("hub.f.none") }} <button class="link" @click="clearFilter">{{ t("hub.f.clear") }}</button></p>

    <h2 v-if="planned.length">{{ t("hub.planned") }}</h2>
    <section v-if="planned.length" class="cards">
      <div v-for="c in planned" :key="c.id" class="card planned">
        <span class="icon">{{ c.icon }}</span>
        <strong>{{ c.name[lang] }}</strong>
        <span>{{ c.desc[lang] }}</span>
        <em>{{ t("hub.soon") }}</em>
      </div>
    </section>

    <footer class="hub-links">
      <a href="./index.html">⌂ {{ t("nav.home") }}</a>
      <a :href="GAMES_SITE" target="_blank" rel="noopener">🎲 {{ t("nav.gallery") }}</a>
      <span v-if="build.label || build.sha" class="build">
        {{ build.label }}<template v-if="build.label && build.sha"> · </template>
        <a v-if="build.url" :href="build.url" target="_blank" rel="noopener" class="sha">{{ build.sha }}</a>
      </span>
    </footer>
  </main>
  <ImposePreview />
  <ToastHost />
</template>

<style scoped>
.topbar {
  height: 52px;
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 18px;
  background: var(--bg-inverse);
  color: #fff;
}
.home {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid rgb(255 255 255 / 0.25);
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  color: var(--on-dark);
  text-decoration: none;
}
.home span {
  font-size: 16px;
  line-height: 1;
}
.home:hover {
  color: #fff;
  border-color: rgb(255 255 255 / 0.6);
}
.brand {
  font-size: 17px;
  font-weight: 700;
  color: #fff;
  text-decoration: none;
}
.crumbs {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
  font-size: 15px;
}
.crumbs .sep {
  color: var(--on-dark);
  opacity: 0.7;
}
.crumbs {
  overflow: hidden;
}
.crumbs .sep {
  flex-shrink: 0;
}
/* A long event or station name shrinks, cut short, rather than run under the bar's buttons. */
.crumbs .link {
  color: var(--on-dark);
  text-decoration: none;
  white-space: nowrap;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.print-opts {
  position: relative;
}
.print-opts summary {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  font-size: 13px;
  color: var(--on-dark);
  padding: 5px 10px;
  border-radius: 8px;
}
.print-opts summary::-webkit-details-marker {
  display: none;
}
.print-opts summary:hover,
.print-opts[open] summary {
  background: #fff2;
  color: #fff;
}
.print-list {
  position: absolute;
  top: calc(100% + 8px);
  inset-inline-end: 0;
  z-index: 20;
  min-width: 190px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow-pop);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bw-note {
  font-size: 12px;
  line-height: 1.45;
  color: var(--ok);
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: 260px;
  border-top: 1px solid var(--border);
  padding-top: 6px;
}
.bw-note.bad {
  color: #8a5a00;
}
.print-list .impose {
  color: var(--rock);
  font-size: 14px;
}
.crumbs .link:hover {
  color: #fff;
}
.impose {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--on-dark);
  white-space: nowrap;
  cursor: pointer;
}
.impose input {
  margin: 0;
}
.themes {
  position: relative;
}
.themes summary {
  list-style: none;
  cursor: pointer;
  display: flex;
  padding: 4px;
  border-radius: 50%;
}
.themes summary::-webkit-details-marker {
  display: none;
}
.themes summary:hover {
  background: #fff2;
}
.swatch {
  display: inline-block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid #fff;
  flex-shrink: 0;
}
.theme-list {
  position: absolute;
  top: calc(100% + 8px);
  inset-inline-end: 0;
  z-index: 20;
  min-width: 170px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow-pop);
  padding: 6px;
  display: flex;
  flex-direction: column;
}
.theme-list button {
  display: flex;
  align-items: center;
  gap: 10px;
  background: none;
  color: var(--rock);
  text-align: start;
  font-weight: 500;
  padding: 7px 10px;
}
.theme-list button .swatch {
  border-color: var(--border);
}
.theme-list button.active {
  background: var(--tint);
  font-weight: 700;
}
.bar-items {
  display: contents;
}
.burger {
  display: none;
  background: #fff2;
  color: #fff;
  line-height: 0;
  padding: 8px;
  border-radius: var(--r-sm);
}
.burger:hover:not(:disabled) {
  background: #fff3;
}
.events-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--on-dark);
  text-decoration: none;
  font-weight: 600;
  font-size: 14px;
  padding: 6px 12px;
  border-radius: var(--r-sm);
  transition: background var(--t-fast) var(--ease);
}
.events-btn:hover,
.events-btn.active {
  background: #fff2;
  color: #fff;
}
.events-btn .lucide,
.menu-btn .lucide:first-child,
.print-opts summary .lucide:first-child {
  margin: 0;
}
.events-banner {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0 0 28px;
  padding: 14px 18px;
  border-radius: 10px;
  background: var(--tint);
  border: 1px solid var(--border);
  color: var(--rock);
  text-decoration: none;
  font-size: 14px;
  line-height: 1.45;
}
.events-banner strong {
  font-size: 16px;
}
.events-banner:hover {
  border-color: var(--copper);
}
.crumbs .here {
  color: #fff;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu {
  position: relative;
}
.menu-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  color: var(--on-dark);
  padding: 6px 12px;
  font-size: 14px;
  font-weight: 600;
  border-radius: var(--r-sm);
}
.menu-btn:hover:not(:disabled),
.menu-btn[aria-expanded="true"] {
  background: #fff2;
  color: #fff;
}
.caret {
  opacity: 0.7;
}
.menu-list {
  position: absolute;
  top: calc(100% + 6px);
  inset-inline-end: 0;
  min-width: 300px;
  max-height: calc(100vh - 80px);
  overflow-y: auto;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow-pop);
  padding: 6px;
  display: flex;
  flex-direction: column;
}
.menu-list a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  color: var(--rock);
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
}
.menu-list a:hover {
  background: var(--tint);
}
.menu-list a.active {
  background: var(--copper);
  color: var(--on-accent);
}
.menu-list .icon {
  width: 20px;
  text-align: center;
  color: var(--copper);
}
.menu-list a.active .icon {
  color: var(--on-accent);
}
.lang {
  display: flex;
  gap: 4px;
}
.lang button {
  background: transparent;
  color: var(--on-dark);
  padding: 5px 10px;
  font-size: 13px;
  border-radius: var(--r-sm);
}
.lang button:hover:not(:disabled) {
  background: #fff2;
  color: #fff;
}
.lang button.active {
  background: #fff2;
  color: #fff;
}

.hub {
  max-width: 1040px;
  margin: 0 auto;
  padding: 36px 24px 60px;
}
.hub h1 {
  font-size: 28px;
}
.hub h2 {
  font-size: 18px;
  margin: 36px 0 12px;
  color: var(--muted);
}
.lead {
  color: var(--muted);
  margin: 8px 0 20px;
  max-width: 640px;
  line-height: 1.5;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
}
.card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--rock);
  text-decoration: none;
  font-size: 14px;
  line-height: 1.45;
}
a.card:hover {
  border-color: var(--copper);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
}
.card strong {
  font-size: 16px;
}
.card .icon {
  font-size: 24px;
  color: var(--copper);
}
.filters {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0 0 16px;
}
.filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.filter-top {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  margin-bottom: 4px;
}
.search {
  flex: 1 1 16em;
  max-width: 28em;
  font: inherit;
  font-size: 14px;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--rock);
}
.sort {
  font-size: 13px;
  font-weight: 700;
  color: var(--muted);
  display: flex;
  gap: 6px;
  align-items: center;
}
.sort select {
  font: inherit;
  font-weight: 400;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--rock);
}
.filter button .n {
  font-size: 11px;
  opacity: 0.65;
  margin-inline-start: 2px;
}
.filter button:disabled {
  opacity: 0.4;
  cursor: default;
}
@media (max-width: 600px) {
  .filter-name {
    flex-basis: 100%;
  }
}
.filter-count .hint {
  margin-inline-start: 4px;
}
.filter-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--muted);
  min-width: 7.5em;
}
.filter button {
  font: inherit;
  font-size: 13px;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--rock);
  cursor: pointer;
}
.filter button.on {
  background: var(--copper);
  border-color: var(--copper);
  color: #fff;
}
.filter-count,
.none {
  font-size: 13px;
  color: var(--muted);
  margin: 2px 0 0;
}
.filters .link,
.none .link {
  background: none;
  border: none;
  padding: 0 6px;
  color: inherit;
  text-decoration: underline;
  font: inherit;
  cursor: pointer;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: auto;
  padding-top: 4px;
}
.tag {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--muted);
}
.tag.level {
  color: var(--rock);
  font-weight: 700;
}
.tag.prep {
  border-style: dashed;
}
.card-top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.card .kinds {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--muted);
}
.card.planned {
  opacity: 0.7;
}
.card em {
  font-style: normal;
  font-size: 12px;
  color: var(--muted);
}

/* Narrower screens: the bar wraps, the breadcrumbs get a row of their own. */
@media (max-width: 1100px) {
  .topbar {
    height: auto;
    min-height: 52px;
    flex-wrap: wrap;
    gap: 8px 16px;
    padding: 8px 14px;
  }
  .crumbs {
    order: 10;
    flex-basis: 100%;
  }
  .crumbs.none {
    display: none;
  }
  .events-btn {
    margin-inline-start: auto;
  }
}
/* Phones and narrow windows: the bar's items fold into the ☰ menu. */
@media (max-width: 900px) {
  .burger {
    display: block;
    margin-inline-start: auto;
  }
  .bar-items {
    display: none;
  }
  .bar-items.open {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    position: absolute;
    top: 100%;
    inset-inline: 0;
    z-index: 30;
    padding: 14px 18px 18px;
    background: var(--bg-inverse);
    border-top: 1px solid rgb(255 255 255 / 0.15);
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.3);
    max-height: calc(100vh - 60px);
    overflow-y: auto;
  }
  .bar-items .events-btn {
    margin-inline-start: 0;
  }
  .bar-items .impose {
    font-size: 14px;
  }
  .bar-items .menu,
  .bar-items .print-opts,
  .bar-items .themes {
    position: static;
    align-self: stretch;
  }
  .bar-items .menu-list,
  .bar-items .print-list,
  .bar-items .theme-list {
    position: static;
    margin-top: 8px;
    min-width: 0;
    max-height: 45vh;
    overflow-y: auto;
  }
}
@media (max-width: 600px) {
  .topbar {
    position: relative;
    gap: 8px 10px;
    padding: 8px 10px;
  }
  .home {
    padding: 4px 8px;
  }
  .home-name {
    display: none;
  }
  .brand {
    font-size: 15px;
  }
  .crumbs {
    font-size: 14px;
    gap: 6px;
  }
  .impose {
    font-size: 12px;
  }
  .lang button {
    padding: 4px 7px;
  }
  .hub {
    padding: 24px 14px 48px;
  }
}
@media print {
  .topbar {
    display: none;
  }
}
.hub-links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 24px;
  margin-top: 36px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
  font-size: 14px;
}
.hub-links a {
  color: var(--copper);
  font-weight: 600;
  text-decoration: none;
}
.hub-links a:hover {
  text-decoration: underline;
}
.hub-links .build {
  margin-inline-start: auto;
  color: var(--muted);
  font-size: 12px;
}
.hub-links .build .sha {
  font-family: ui-monospace, monospace;
  font-weight: 400;
}
</style>
