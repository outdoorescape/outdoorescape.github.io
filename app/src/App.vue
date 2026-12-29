<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import { CHALLENGES } from "./challenges.js";
import { addMessages, lang, LANGS, t } from "./i18n.js";
import "./events/messages.js";
import StudioHome from "./StudioHome.vue";
import "./events/playtestMessages.js";
import "./events/publishMessages.js";
import "./events/pageMessages.js";
import "./events/playMessages.js";
import { challengeOf, findEvent } from "./events/events.js";
import { eventLabels } from "./play/route.js";
import { accountsOn } from "./account/config.js";
import { imposeOn } from "./print/impose.js";
import { brandOn } from "./print/brand.js";
import { desertCards } from "./print/cardStyle.js";
import { bwPreview, bwProblems, readCardColours } from "./print/bwCheck.js";
import ImposePreview from "./components/ImposePreview.vue";
import ToastHost from "./components/ToastHost.vue";
import PagesBar from "./components/PagesBar.vue";
import BrandMark from "./components/BrandMark.vue";
import { CalendarDays, ChevronDown, LayoutGrid, Menu, Printer, UserRound, X } from "lucide-vue-next";
import { account } from "./account/account.js";
import { newsCount } from "./account/organisers.js";
// The account page's words load with it; only its name is needed up here.
addMessages({ he: { "accp.nav": "החשבון שלי", "accp.navSignIn": "התחברות", "adm.nav": "ניהול" }, en: { "accp.nav": "My account", "accp.navSignIn": "Sign in", "adm.nav": "Admin" }, es: { "accp.nav": "Mi cuenta", "accp.navSignIn": "Iniciar sesión", "adm.nav": "Administración" } });
import { theme, THEMES } from "./theme.js";
// Signed in: events are saved to the account as they change, from any page.
if (accountsOn) import("./account/sync.js").then((m) => m.startSync());
// The events' screens load when first opened: a challenge on its own needs none of them.
const EventsHome = defineAsyncComponent(() => import("./events/EventsHome.vue"));
const EventPage = defineAsyncComponent(() => import("./events/EventPage.vue"));
const StationView = defineAsyncComponent(() => import("./events/StationView.vue"));
const EventPrint = defineAsyncComponent(() => import("./events/EventPrint.vue"));
const TeamsPrint = defineAsyncComponent(() => import("./events/TeamsPrint.vue"));
const ExtraPrint = defineAsyncComponent(() => import("./events/ExtraPrint.vue"));
const GamePage = defineAsyncComponent(() => import("./events/GamePage.vue"));
const PlaytestImport = defineAsyncComponent(() => import("./events/PlaytestImport.vue"));
const EventQr = defineAsyncComponent(() => import("./events/EventQr.vue"));
const PublishSetup = defineAsyncComponent(() => import("./publish/PublishSetup.vue"));
const AccountPage = defineAsyncComponent(() => import("./account/AccountPage.vue"));
const RunPage = defineAsyncComponent(() => import("./events/RunPage.vue"));
const AdminPage = defineAsyncComponent(() => import("./account/AdminPage.vue"));

// The colour theme menu in the top bar.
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
  const path = e.composedPath();
  if (themeMenu.value?.open && !path.includes(themeMenu.value)) themeMenu.value.open = false;
  if (printMenu.value?.open && !path.includes(printMenu.value)) printMenu.value.open = false;
};
document.addEventListener("click", closeThemeMenu);
onBeforeUnmount(() => document.removeEventListener("click", closeThemeMenu));

// Hash routing: studio.html is the hub, studio.html#/<id> opens a challenge.
const route = ref(location.hash.replace(/^#\/?/, ""));
const onHash = () => (route.value = location.hash.replace(/^#\/?/, ""));
window.addEventListener("hashchange", onHash);
onBeforeUnmount(() => window.removeEventListener("hashchange", onHash));

const current = computed(() => CHALLENGES.find((c) => c.id === route.value && c.component) || null);
// The open challenge, for its "play it here" (components/PhoneOption.vue).
provide("toolType", computed(() => current.value?.id || ""));
provide("toolKey", computed(() => current.value?.storageKey || ""));

// Event pages: #/events, #/event/<id>, #/event/<id>/station/<sid>, #/event/<id>/print/<players|gm|labels|day|all>,
// #/event/<id>/page (the game's web pages)
const eventRoute = computed(() => {
  if (route.value === "events") return { view: "list" };
  if (route.value === "account") return { view: "account" };
  if (route.value === "admin") return { view: "admin" };
  // From the front page: straight into the quick-game wizard, or to the examples.
  const start = route.value.match(/^events\/(quick|examples)$/);
  if (start) return { view: "list", start: start[1] };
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
  // A live or long-lived run of the game, as its organisers watch it.
  const live = route.value.match(/^event\/([^/]+)\/live\/([\w-]+)$/);
  if (live) return { view: "live", eventId: live[1], runId: live[2] };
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
    if (i >= 0) list.push({ label: `${t("ev.station", { n: eventLabels(event, lang.value)[i] })} · ${challengeOf(event.stations[i])?.name[lang.value] || ""}` });
  }
  if (r.view === "teams") list.push({ label: t(r.kind === "hide" ? "ev.teamsHide" : "ev.teamsCards") });
  if (r.view === "publishing") list.push({ label: t("pub.setupHeading") });
  if (r.view === "playtest") list.push({ label: t("pt.nav") });
  if (r.view === "account") return [{ label: t("accp.nav") }];
  if (r.view === "admin") return [{ label: t("accp.nav"), href: "#/account" }, { label: t("adm.nav") }];
  if (event && r.view === "page") list.push({ label: t("gp.nav") });
  if (event && r.view === "qr") list.push({ label: t("play.qr") });
  if (event && r.view === "live") list.push({ label: "🏁" });
  if (event && r.view === "extra") list.push({ label: t(r.kind === "certificate" ? "ev.certificate" : "ev.storyCard") });
  if (event && r.view === "print") list.push({ label: t({ gm: "ev.printGm", labels: "ev.printLabels", day: "ev.printDay" }[r.kind] || "ev.printPlayers") });
  return list;
});
const ready = CHALLENGES.filter((c) => c.component);

// The challenge menu: a button in the top bar opens the list. On narrow
// screens the bar's items fold into one menu (☰), closed again by moving on.
const menuOpen = ref(false);
const menu = ref(null);
const navOpen = ref(false);
const bar = ref(null);
// Inside, by the path the tap took: the tapped icon may already be gone
// (☰ turns into ✕ before this runs), so contains() would say "outside".
const tappedIn = (e, el) => !!el && e.composedPath().includes(el);
const onDocClick = (e) => {
  if (menuOpen.value && menu.value && !tappedIn(e, menu.value)) menuOpen.value = false;
  if (navOpen.value && bar.value && !tappedIn(e, bar.value)) navOpen.value = false;
};
// A link in the menus closes them at once, before the next page draws (and
// even when it's the page already open, which changes no address).
const onBarItem = (e) => {
  if (e.target.closest("a")) menuOpen.value = navOpen.value = false;
};
const onKey = (e) => {
  if (e.key === "Escape") menuOpen.value = navOpen.value = false;
};
document.addEventListener("click", onDocClick);
document.addEventListener("keydown", onKey);
window.addEventListener("hashchange", () => (menuOpen.value = navOpen.value = false));
// The bar's height, for what sits under it (it grows to two rows when the
// breadcrumbs need a row of their own).
let barSize;
onMounted(() => {
  barSize = new ResizeObserver(() => document.documentElement.style.setProperty("--bar-h", `${bar.value.offsetHeight}px`));
  barSize.observe(bar.value);
});
onBeforeUnmount(() => barSize?.disconnect());
onBeforeUnmount(() => {
  document.removeEventListener("click", onDocClick);
  document.removeEventListener("keydown", onKey);
});
</script>

<template>
  <header class="topbar" ref="bar">
    <a class="home" href="./index.html" :title="t('nav.home')"><BrandMark :size="32" /><span class="home-name">Outdoor Escape</span></a>
    <a class="brand" href="#/">{{ t("app.title") }}</a>
    <nav class="crumbs" :class="{ none: !crumbs.length, deep: crumbs.length > 1 }">
      <template v-for="(c, i) in crumbs" :key="i">
        <span class="sep">{{ lang === "he" ? "‹" : "›" }}</span>
        <a v-if="c.href" :href="c.href" class="link">{{ c.label }}</a>
        <span v-else class="here">{{ c.label }}</span>
      </template>
    </nav>
    <button class="burger" :aria-expanded="navOpen" :aria-label="t('nav.menu')" :title="t('nav.menu')" @click="navOpen = !navOpen">
      <component :is="navOpen ? X : Menu" :size="20" aria-hidden="true" />
    </button>
    <div class="bar-items" :class="{ open: navOpen }" @click="onBarItem">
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
    <a class="events-btn" href="#/events" :class="{ active: eventRoute && !['account', 'admin'].includes(eventRoute.view) }"><CalendarDays :size="16" aria-hidden="true" />{{ t("ev.nav") }}</a>
    <a v-if="accountsOn" class="events-btn me" href="#/account" :class="{ active: ['account', 'admin'].includes(eventRoute?.view) }">
      <img v-if="account.user?.picture" :src="account.user.picture" alt="" referrerpolicy="no-referrer" />
      <UserRound v-else :size="16" aria-hidden="true" /><span class="me-label">{{ account.user ? t("accp.nav") : t("accp.navSignIn") }}</span>
      <span v-if="newsCount(account.user)" class="news-dot" :aria-label="String(newsCount(account.user))">{{ newsCount(account.user) }}</span>
    </a>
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
  <PagesBar v-if="current" />
  <EventsHome v-else-if="eventRoute?.view === 'list'" :key="eventRoute.start || 'list'" :start="eventRoute.start || ''" />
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
  <AccountPage v-else-if="eventRoute?.view === 'account'" />
  <RunPage v-else-if="eventRoute?.view === 'live'" :key="eventRoute.runId" :event-id="eventRoute.eventId" :run-id="eventRoute.runId" />
  <AdminPage v-else-if="eventRoute?.view === 'admin'" />
  <TeamsPrint v-else-if="eventRoute?.view === 'teams'" :key="eventRoute.kind" :group="eventRoute.group" :kind="eventRoute.kind" />
  <ExtraPrint v-else-if="eventRoute?.view === 'extra'" :key="`x-${eventRoute.kind}`" :event-id="eventRoute.eventId" :kind="eventRoute.kind" />
  <EventPrint v-else-if="eventRoute?.view === 'print'" :key="eventRoute.kind" :event-id="eventRoute.eventId" :kind="eventRoute.kind" />

  <StudioHome v-else />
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
  gap: 9px;
  padding-inline-end: 12px;
  border-inline-end: 1px solid rgb(255 255 255 / 0.22);
  font-family: "Rubik", "Heebo", sans-serif;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.01em;
  white-space: nowrap;
  color: #fff;
  text-decoration: none;
}
.home .mark {
  transition: transform var(--t) var(--ease);
}
.home:hover .mark {
  transform: rotate(-8deg);
}
.brand {
  font-size: 16px;
  font-weight: 600;
  color: var(--on-dark);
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
.news-dot {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #e8590c;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
}
/* Narrower screens: the account button is its icon (the full menu ☰ shows the words). */
@media (max-width: 1320px) and (min-width: 901px) {
  .lang {
    gap: 2px;
  }
  .lang button {
    padding: 5px 7px;
  }
  .events-btn.me .me-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
}
.events-btn.me img {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: block;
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
  flex-wrap: wrap;
  gap: 4px;
}
.lang button {
  white-space: nowrap;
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

/* Mid-width screens: deep breadcrumbs (an event's station, its pages) get a
   row of their own, rather than shrink to a letter each. */
@media (max-width: 1400px) and (min-width: 1101px) {
  .topbar:has(.crumbs.deep) {
    height: auto;
    min-height: 52px;
    flex-wrap: wrap;
    gap: 8px 24px;
    padding: 8px 18px;
  }
  .crumbs.deep {
    order: 10;
    flex-basis: 100%;
  }
  .topbar:has(.crumbs.deep) .events-btn {
    margin-inline-start: auto;
  }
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
    padding-inline-end: 8px;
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
}
@media print {
  .topbar {
    display: none;
  }
}
</style>
