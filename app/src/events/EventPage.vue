<script setup>
// One event: the game's flow at a glance, then tabs for its stations,
// printing, its web pages and sharing.
import { computed, nextTick, reactive, ref, watch } from "vue";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Award, GripVertical, BookOpen, Check, ClipboardList, Copy, ChevronDown, ChevronsDownUp, ChevronsUpDown, Download, Hourglass, KeyRound, ListTodo, MapPin, Moon, PartyPopper, Pencil, Printer, Smartphone, Tag, Trash2 } from "lucide-vue-next";
import "./messages.js";
import "./pageMessages.js";
import "./flowMessages.js";
import { phoneChoice } from "../tools/phoneCards.js";
import { CHALLENGES } from "../challenges.js";
import { lang, t } from "../i18n.js";
import { convert, METHODS } from "../tools/lockcode/lockcode.js";
import { ruleHolds } from "./codeRule.js";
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
  publishState,
  removeStation,
  stationKey,
  touch,
} from "./events.js";
import { prepareTry, shortTry } from "./tryout.js";
import { account } from "../account/account.js";
import { hasServer } from "../account/api.js";
import { server } from "../publish/publisher.js";
import { qrPath } from "../play/qr.js";
import { STORIES } from "./stories.js";
import { THEMES } from "../theme.js";
import { captureSheets, sheetStyles } from "./capture.js";
import "./publishMessages.js";
import { checkFlow, lockTypeOf } from "./flow.js";
import { pageOf } from "./stationPage.js";
import { keysIn, newReleaseCode, ownerOf, playBase, releaseLink, releaseOf, stationLabels, warmUps } from "../play/gamelink.js";
import { canNfc, readTag, tagKey, tagLabel, writeTag } from "../play/nfc.js";
import { newPieceCode, pieceLink } from "../play/gamelink.js";
import { huntOk, planHunt } from "../tools/taghunt/taghunt.js";
import { withDefaults } from "../tools/toolDefaults.js";
import { knownTags, rememberTag } from "./tagLibrary.js";
import { HAS_CODE, LOCK_TYPES, PHONE_LOCKS, sameCode, symbols } from "../locks/locks.js";
import GpsPlace from "../locks/GpsPlace.vue";
import LockSim from "../locks/LockSim.vue";
import StationThumb from "./StationThumb.vue";
import PlayPanel from "./PlayPanel.vue";
import PlaytestsPanel from "./PlaytestsPanel.vue";
import PublishPanel from "./PublishPanel.vue";
import OrganisersPanel from "./OrganisersPanel.vue";
import LivePanel from "./LivePanel.vue";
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

// A mixed game: each station on paper or on the phone's screen, chosen in its
// challenge (settings.phone) or here.
const stationSettings = (st) => {
  try {
    return JSON.parse(localStorage.getItem(stationKey(event.value.id, st.id))) || {};
  } catch {
    return {};
  }
};
const phoneOf = (st) => (settingsSeen.value, phoneChoice(st, stationSettings(st), event.value.page?.lang || lang.value));
// The size of a station's printed page, on the overview: 📱 when it's played
// on the phone (and its pages aren't printed as a spare).
function sizeOf(st) {
  settingsSeen.value;
  if (phoneOf(st) === "phone" && event.value.phonePages !== true) return "📱";
  const page = pageOf(st.type, stationSettings(st));
  return page ? `${page.paper}${page.landscape ? " ↔" : ""}` : "";
}
function setPhone(st, on) {
  const s = stationSettings(st);
  s.phone = on;
  localStorage.setItem(stationKey(event.value.id, st.id), JSON.stringify(s));
  touch(event.value);
  settingsSeen.value++;
}
const mix = computed(() => {
  if (!event.value) return null;
  const at = event.value.stations.map(phoneOf);
  const phone = at.filter((x) => x === "phone").length;
  const could = at.filter((x) => x === "paper").length;
  return { phone, paper: at.length - phone, could };
});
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
// The try-out for a phone: a short link (and QR code) when signed in, else the long one.
const phoneTry = ref(null);
const TRY_MINUTES = 10;
async function copyPhoneTry() {
  await navigator.clipboard.writeText(phoneTry.value.url);
  phoneTry.value.copied = true;
  setTimeout(() => phoneTry.value && (phoneTry.value.copied = false), 1800);
}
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
      // A few stations at a time: each mostly waits for its pages to settle.
      let done = 0;
      let next = 0;
      const copy = async () => {
        while (next < ev.stations.length) {
          const i = next++;
          const st = ev.stations[i];
          const component = challengeOf(st)?.component;
          sheets[i] = component ? await captureSheets(component, stationKey(ev.id, st.id), ["puzzle"], {}, { cardTheme: gameTheme(ev), teamMark: ev.team || null }) : [];
          tryStatus.value = t("pub.copying", { n: Math.min(++done + 1, ev.stations.length), of: ev.stations.length });
        }
      };
      tryStatus.value = t("pub.copying", { n: 1, of: ev.stations.length });
      await Promise.all(Array.from({ length: 4 }, copy));
    }
    tryStatus.value = "…";
    const css = sheets.some((s) => s.length) ? await sheetStyles() : "";
    const url = await prepareTry(ev, { nameOf, sheets, css });
    if (win) win.location.href = url;
    else window.open(url, "_blank");
    const short = hasServer() && !!account.token;
    phoneTry.value = { url, short: false, making: short };
    if (short) {
      try {
        const left = await shortTry(ev.play.id, { send: (game) => server("/tries", { method: "POST", body: game }) });
        phoneTry.value = { url: left.url, short: true, qr: qrPath(left.url) };
      } catch {
        phoneTry.value = { url, short: false };
      }
    }
  } catch {
    win?.close();
  } finally {
    tryBusy.value = false;
    tryStatus.value = "";
  }
}
// A station without an answer whose puzzle has a message: offer the message.
const messageForAnswer = (i) => flow.value[i]?.issues.find((x) => x.code === "flow-no-answer")?.message || "";
function useMessage(i) {
  event.value.stations[i].answer = messageForAnswer(i);
}
// Stations whose challenge was never changed: nothing saved but, perhaps, the phone choice.
const untouchedIds = () =>
  new Set(event.value.stations.filter((st) => challengeOf(st)?.component && !Object.keys(stationSettings(st)).some((k) => k !== "phone")).map((st) => st.id));
const flow = computed(() =>
  event.value ? (settingsSeen.value, checkFlow(event.value.stations, { empty, untouched: untouchedIds(), messageOf, labels: labels.value })) : [],
);
const problems = computed(() =>
  flow.value
    .flatMap((f, i) => f.issues.map((x) => ({ ...x, i, n: labels.value[i] })))
    .sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1)),
);
const label = (st) => st.title || challengeOf(st)?.name[lang.value] || "";

// The event's four steps, each with where it stands: build the stations,
// print, publish the phone game and web page, then share or keep a copy.
const STEPS = ["stations", "print", "web", "share"];
const errors = computed(() => problems.value.filter((p) => p.level === "error"));
const published = computed(() => (event.value ? publishState(event.value) : "none"));
const steps = computed(() => {
  const ev = event.value;
  if (!ev) return [];
  const n = ev.stations.length;
  const built = n > 0 && !errors.value.length;
  return [
    { id: "stations", done: built, state: !n ? t("step.stations.none") : errors.value.length ? t("step.stations.fix", { n: errors.value.length }) : t("step.stations.ok", { n }) },
    { id: "print", done: built, state: built ? t("step.print.ok") : t("step.print.wait") },
    {
      id: "web",
      done: published.value === "current",
      state: published.value === "none" ? t("step.web.none") : published.value === "changed" ? t("step.web.changed") : t("step.web.live"),
    },
    { id: "share", done: false, optional: true, state: t("step.share.state") },
  ];
});
// What's still to do, in a line.
const left = computed(() => {
  const ev = event.value;
  if (!ev) return [];
  const out = [];
  if (!ev.stations.length) out.push(t("step.left.add"));
  else if (errors.value.length) out.push(t("step.left.fix", { list: [...new Set(errors.value.map((p) => p.n))].join(", ") }));
  if (published.value === "none") out.push(t("step.left.publish"));
  else if (published.value === "changed") out.push(t("step.left.republish"));
  return out;
});
const nextStep = (id) => STEPS[STEPS.indexOf(id) + 1];
function goStep(id) {
  tab.value = id;
  requestAnimationFrame(() => document.querySelector(".steps")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
}

function add() {
  addStation(event.value, newType.value);
}
// The organisers open the station: never together with "on arrival", and
// with a code of its own from the first time.
function releaseOn(st) {
  if (!st.release) return;
  st.arrive = false;
  st.releaseCode ||= newReleaseCode();
}
// A station hidden in an NFC tag: the tag holds its opening link, the same
// as its QR card. Chrome on Android writes it from here; on other phones an
// app such as NFC Tools writes the copied link.
const nfcOn = canNfc();
const nfcBusy = ref("");
const nfcSaid = reactive({});
function tagLink(st, i) {
  const ev = event.value;
  ev.play ||= {};
  ev.play.id ||= Math.random().toString(36).slice(2, 10);
  return releaseLink(playBase(), ev.play.id, i, releaseOf(st));
}
function nfcSay(st, key) {
  nfcSaid[st.id] = key;
  setTimeout(() => nfcSaid[st.id] === key && (nfcSaid[st.id] = ""), 4000);
}
async function writeNfc(st, i) {
  nfcBusy.value = st.id;
  try {
    await writeTag(tagLink(st, i));
    nfcSay(st, "nfc.written");
  } catch {
    nfcSay(st, "nfc.failed");
  }
  nfcBusy.value = "";
}
// A tag that's already in place (a crag's tag, a sign's): read once here,
// it opens the station by its serial number. Only its key is kept.
async function readNfc(st) {
  nfcBusy.value = `read-${st.id}`;
  try {
    const tag = await readTag();
    const key = tagKey(tag.serial);
    if (!key) nfcSay(st, "nfc.noSerial");
    else if ((st.nfcTags || []).some((t) => t.key === key)) nfcSay(st, "nfc.already");
    else {
      st.nfcTags = [...(st.nfcTags || []), { key, label: tagLabel(tag), links: tag.links.slice(0, 2), texts: tag.texts.slice(0, 2) }];
      rememberTag({ key, label: tagLabel(tag), links: tag.links });
      nfcSay(st, "nfc.added");
    }
  } catch (e) {
    nfcSay(st, e?.message === "unreadable" ? "nfc.unreadable" : "nfc.failed");
  }
  nfcBusy.value = "";
}
// A tag hunt played on the phone: a tag for each piece. Each piece gets its
// own code from the start (kept with the station), so its tag can be written
// at any time, and a try-out can pretend to touch it.
function huntPlan(st) {
  if (st.type !== "tag-hunt") return null;
  settingsSeen.value;
  const s = withDefaults(st.type, stationSettings(st), event.value.page?.lang || lang.value);
  if (s.phone === false) return null;
  const plan = planHunt(s);
  return huntOk(plan) ? plan : null;
}
watch(
  () => [settingsSeen.value, event.value?.stations.map((st) => st.type).join()],
  () => {
    for (const st of event.value?.stations || []) {
      const plan = huntPlan(st);
      if (!plan) continue;
      const pieces = [...(st.tagHunt?.pieces || [])];
      let changed = !st.tagHunt;
      for (const pc of plan.pieces) {
        if (pieces[pc.k]?.code) continue;
        pieces[pc.k] = { ...(pieces[pc.k] || {}), code: newPieceCode() };
        changed = true;
      }
      if (changed) st.tagHunt = { ...(st.tagHunt || {}), pieces };
    }
  },
  { immediate: true },
);
const pieceOf = (st, k) => st.tagHunt?.pieces?.[k] || {};
function pieceTagLink(st, i, k) {
  const ev = event.value;
  ev.play ||= {};
  ev.play.id ||= Math.random().toString(36).slice(2, 10);
  return pieceLink(playBase(), ev.play.id, i, k, pieceOf(st, k).code);
}
async function writePiece(st, i, k) {
  nfcBusy.value = `w-${st.id}-${k}`;
  try {
    await writeTag(pieceTagLink(st, i, k));
    nfcSaid[`${st.id}.${k}`] = "nfc.written";
  } catch {
    nfcSaid[`${st.id}.${k}`] = "nfc.failed";
  }
  nfcBusy.value = "";
}
async function copyPiece(st, i, k) {
  await navigator.clipboard.writeText(pieceTagLink(st, i, k));
  nfcSaid[`${st.id}.${k}`] = "nfc.copied";
}
async function readPieceTag(st, k) {
  nfcBusy.value = `r-${st.id}-${k}`;
  const at = `${st.id}.${k}`;
  try {
    const tag = await readTag();
    const key = tagKey(tag.serial);
    const pieces = [...(st.tagHunt?.pieces || [])];
    if (!key) nfcSaid[at] = "nfc.noSerial";
    else if (pieces.some((p) => p?.tags?.some((t) => t.key === key))) nfcSaid[at] = "nfc.already";
    else {
      pieces[k] = { ...(pieces[k] || {}), tags: [...(pieces[k]?.tags || []), { key, label: tagLabel(tag) }] };
      rememberTag({ key, label: tagLabel(tag), links: tag.links });
      st.tagHunt = { ...(st.tagHunt || {}), pieces };
      nfcSaid[at] = "nfc.added";
    }
  } catch (e) {
    nfcSaid[at] = e?.message === "unreadable" ? "nfc.unreadable" : "nfc.failed";
  }
  nfcBusy.value = "";
}
function dropPieceTag(st, k, j) {
  const pieces = [...st.tagHunt.pieces];
  pieces[k] = { ...pieces[k], tags: pieces[k].tags.filter((_, n) => n !== j) };
  st.tagHunt = { ...st.tagHunt, pieces };
}
// "My NFC tags" (events/tagLibrary.js): known tags a station can take
// without reading them again, on any device.
const myTags = computed(() => knownTags(allEvents));
const usedIn = (st) => new Set([...(st.nfcTags || []), ...(st.tagHunt?.pieces || []).flatMap((p) => p?.tags || [])].map((t) => t.key));
const tagChoices = (st) => myTags.value.filter((t) => !usedIn(st).has(t.key));
const nameOf = (t) => t.label || `#${t.key.slice(4, 12).toUpperCase()}`;
function pickTag(st, key) {
  const tag = myTags.value.find((t) => t.key === key);
  if (!tag) return;
  st.nfcTags = [...(st.nfcTags || []), { key, label: tag.label, links: tag.links || [] }];
}
function pickPieceTag(st, k, key) {
  const tag = myTags.value.find((t) => t.key === key);
  if (!tag) return;
  const pieces = [...(st.tagHunt?.pieces || [])];
  pieces[k] = { ...(pieces[k] || {}), tags: [...(pieces[k]?.tags || []), { key, label: tag.label }] };
  st.tagHunt = { ...(st.tagHunt || {}), pieces };
}
function dropTag(st, k) {
  st.nfcTags = st.nfcTags.filter((_, j) => j !== k);
}
async function copyNfc(st, i) {
  await navigator.clipboard.writeText(tagLink(st, i));
  nfcSay(st, "nfc.copied");
}
function remove(st, i) {
  if (confirm(t("ev.confirmRemove", { n: labels.value[i] }))) removeStation(event.value, st.id);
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
  if (folded.value.has(st.id)) toggleFold(st);
  requestAnimationFrame(() => document.getElementById(`st-${st.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
}

// The answer as a lock code, by a chosen method.
const method = reactive({});
function codeFromAnswer(st) {
  const how = method[st.id] || st.codeRule || "keypad";
  const r = convert(st.answer.split("|")[0], { method: how });
  if (!r.code) return;
  st.code = r.code;
  // Kept, so the players' pages carry the rule (see codeRule.js).
  st.codeRule = how;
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
    .map((x, k) => ({ id: x.id, n: labels.value[k], type: lockTypeOf(x) }))
    .filter((x) => x.type === type);
};
const opened = (st) => st.id in trying && !!st.code && sameCode(trying[st.id], st.code, lockTypeOf(st));

// Dragging stations into a new order.
// Moving stations by hand: a card is picked up by its handle and follows the
// pointer (mouse or finger); the others make way as it passes their middle,
// sliding (TransitionGroup). Places come from the layout (offsetTop), not
// from the sliding boxes, so a card mid-slide never counts twice.
const listEl = ref(null);
const lifted = ref(null); // { id, index, grab: the pointer's distance from the card's top }
let pointerY = 0; // in the list's own coordinates
const listTop = () => listEl.value.$el.getBoundingClientRect().top;
const liftedEl = () => (lifted.value ? document.getElementById(`st-${lifted.value.id}`) : null);
function place() {
  const li = liftedEl();
  if (li) li.style.transform = `translateY(${pointerY - lifted.value.grab - li.offsetTop}px)`;
}
function lift(i, e) {
  if (e.button > 0) return;
  const li = document.getElementById(`st-${event.value.stations[i].id}`);
  if (!li) return;
  e.preventDefault();
  pointerY = e.clientY - listTop();
  lifted.value = { id: event.value.stations[i].id, index: i, grab: pointerY - li.offsetTop };
  // On the window: moving the card in the page would end a pointer capture on its handle.
  window.addEventListener("pointermove", follow);
  window.addEventListener("pointerup", settle);
  window.addEventListener("pointercancel", settle);
}
async function follow(e) {
  if (!lifted.value) return;
  pointerY = e.clientY - listTop();
  const lis = [...listEl.value.$el.children];
  const me = liftedEl();
  const mid = pointerY - lifted.value.grab + me.offsetHeight / 2;
  let to = 0;
  lis.forEach((li) => {
    if (li !== me && li.offsetTop + li.offsetHeight / 2 < mid) to++;
  });
  if (to !== lifted.value.index) {
    moveStationTo(event.value, lifted.value.index, to);
    lifted.value.index = to;
    await nextTick();
  }
  place();
  // Near the window's edge, the page scrolls along.
  if (e.clientY < 70) window.scrollBy(0, -14);
  else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
}
function settle() {
  window.removeEventListener("pointermove", follow);
  window.removeEventListener("pointerup", settle);
  window.removeEventListener("pointercancel", settle);
  const li = liftedEl();
  lifted.value = null;
  if (li) li.style.transform = "";
}
// What each station is called: 1, 2, 3 on the route; 2א 2ב for warm-ups.
const labels = computed(() => {
  const list = event.value?.stations || [];
  const L = event.value?.page?.lang || lang.value;
  return stationLabels(list.length, warmUps(list), L === "he" || L === "es" ? L : "en");
});
// A story's words in the game's language (a game without one: Hebrew, as before).
const storyIn = (st) => {
  const L = event.value?.page?.lang;
  return (L === "en" || L === "es" ? st[L] : st.he) || st.en;
};
// Folded station cards: one line each. Remembered per event on this computer.
const foldKey = (id) => `outdoorescape.fold.${id}`;
const folded = ref(new Set());
watch(
  () => event.value?.id,
  (id) => {
    try {
      folded.value = new Set(id ? JSON.parse(localStorage.getItem(foldKey(id)) || "[]") : []);
    } catch {
      folded.value = new Set();
    }
  },
  { immediate: true },
);
function keepFolds(set) {
  folded.value = set;
  localStorage.setItem(foldKey(event.value.id), JSON.stringify([...set]));
}
const isFolded = (st) => folded.value.has(st.id);
function toggleFold(st) {
  const set = new Set(folded.value);
  if (!set.delete(st.id)) set.add(st.id);
  keepFolds(set);
}
const allFolded = computed(() => !!event.value?.stations.length && event.value.stations.every((x) => folded.value.has(x.id)));
const foldAll = (on) => keepFolds(new Set(on ? event.value.stations.map((x) => x.id) : []));
// Folded stations that have something to fix: counted on the bar, and opened together.
const foldedIssues = computed(() => (event.value?.stations || []).filter((x, i) => folded.value.has(x.id) && flow.value[i]?.status !== "ok"));
function openIssues() {
  const set = new Set(folded.value);
  for (const x of foldedIssues.value) set.delete(x.id);
  keepFolds(set);
}

// The overview map: the route's main stations, each with its warm-ups
// hanging below it. [{ main: index, warm: [indexes] }]
const groups = computed(() => {
  const list = event.value?.stations || [];
  const warm = warmUps(list);
  const out = [];
  const byMain = new Map();
  list.forEach((_, i) => {
    if (warm.includes(i)) return;
    const g = { main: i, warm: [] };
    out.push(g);
    byMain.set(i, g);
  });
  for (const i of warm) byMain.get(ownerOf(list.length, warm, i))?.warm.push(i);
  return out;
});
// Dragging on the map (with a mouse): onto a station takes its place; onto
// a station's branch makes the dragged one a warm-up there.
const dragId = ref(null);
const dropAt = ref("");
function dragStart(st, e) {
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", st.id);
  // The drop places show a moment later: changing the page as a drag
  // starts can make the browser drop the drag.
  setTimeout(() => (dragId.value = st.id));
}
function dragEnd() {
  dragId.value = null;
  dropAt.value = "";
}
function dropOnStation(target) {
  const list = event.value.stations;
  const from = list.findIndex((x) => x.id === dragId.value);
  const to = list.indexOf(target);
  dragEnd();
  if (from < 0 || to < 0 || from === to) return;
  // On the route, or in a branch: as the station whose place it takes.
  list[from].warmup = !!target.warmup;
  moveStationTo(event.value, from, to);
}
function dropInBranch(main) {
  const list = event.value.stations;
  const st = list.find((x) => x.id === dragId.value);
  dragEnd();
  if (!st || st === main) return;
  st.warmup = true;
  const from = list.indexOf(st);
  // Right after the main station and the warm-ups already below it.
  let to = list.indexOf(main) + 1;
  while (to < list.length && list[to].warmup && list[to] !== st) to++;
  if (from < to) to--;
  moveStationTo(event.value, from, to);
}
// Onto an arrow of the route (or the flag at its end): a main station
// there, after the station before the arrow and its warm-ups.
function dropOnRoute(after) {
  const list = event.value.stations;
  const st = list.find((x) => x.id === dragId.value);
  dragEnd();
  if (!st) return;
  st.warmup = false;
  const from = list.indexOf(st);
  let to = list.length;
  if (after) {
    to = list.indexOf(after) + 1;
    while (to < list.length && list[to].warmup && list[to] !== st) to++;
  }
  if (from < to) to--;
  moveStationTo(event.value, from, to);
}
// Or by its number: typing another station's number (or 2א) moves this one to its place.
function renumber(i, e) {
  const typed = e.target.value.trim().toLowerCase();
  let to = labels.value.indexOf(typed);
  const n = parseInt(typed, 10);
  if (to < 0 && n >= 1) to = String(n) === typed ? event.value.stations.length - 1 : -1; // past the last: to the end
  if (to >= 0 && to !== i) moveStationTo(event.value, i, to);
  else e.target.value = labels.value[i]; // not a station, or the same: as it was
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
      <h1 class="sr-only">{{ event.name }}</h1>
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
        <!-- An overview map: the route, warm-ups hanging below their station. Drag to move. -->
        <div class="chain" :class="{ dragging: !!dragId }">
          <template v-for="g in groups" :key="event.stations[g.main].id">
            <!-- A station with the arrow after it, so a wrap never leaves an arrow alone. -->
            <div class="hop">
            <div class="node">
              <button
              class="step"
              :class="[flow[g.main]?.status, { over: dropAt === event.stations[g.main].id, dragged: dragId === event.stations[g.main].id }]"
              draggable="true"
              @dragstart="dragStart(event.stations[g.main], $event)"
              @dragend="dragEnd"
              @dragover.prevent="dropAt = event.stations[g.main].id"
              @drop.prevent="dropOnStation(event.stations[g.main])"
              @click="goTo(event.stations[g.main])"
              :title="flow[g.main]?.issues.map((x) => t('problem.' + x.code, x)).join('\n')"
            >
              <span class="no">{{ labels[g.main] }}</span>
              <span class="what">
                <span class="title">{{ event.stations[g.main].icon || challengeOf(event.stations[g.main])?.icon }} {{ label(event.stations[g.main]) }}</span>
                <span v-if="event.stations[g.main].code" class="code">{{ event.stations[g.main].code }}</span>
                <span v-else-if="event.stations[g.main].answer" class="answer">{{ event.stations[g.main].answer }}</span>
              </span>
              <span v-if="sizeOf(event.stations[g.main])" class="size" :title="t('flow.pageSize')">{{ sizeOf(event.stations[g.main]) }}</span>
            </button>
              <div
                class="branch"
                :class="{ on: dropAt === `b${event.stations[g.main].id}` }"
                @dragover.prevent="dropAt = `b${event.stations[g.main].id}`"
                @drop.prevent="dropInBranch(event.stations[g.main])"
              >
                <template v-for="i in g.warm" :key="event.stations[i].id">
                  <button
              class="step warm"
              :class="[flow[i]?.status, { over: dropAt === event.stations[i].id, dragged: dragId === event.stations[i].id }]"
              draggable="true"
              @dragstart="dragStart(event.stations[i], $event)"
              @dragend="dragEnd"
              @dragover.prevent="dropAt = event.stations[i].id"
              @drop.prevent="dropOnStation(event.stations[i])"
              @click="goTo(event.stations[i])"
              :title="flow[i]?.issues.map((x) => t('problem.' + x.code, x)).join('\n')"
            >
              <span class="no">{{ labels[i] }}</span>
              <span class="what">
                <span class="title">{{ event.stations[i].icon || challengeOf(event.stations[i])?.icon }} {{ label(event.stations[i]) }}</span>
                <span v-if="event.stations[i].code" class="code">{{ event.stations[i].code }}</span>
                <span v-else-if="event.stations[i].answer" class="answer">{{ event.stations[i].answer }}</span>
              </span>
              <span v-if="sizeOf(event.stations[i])" class="size" :title="t('flow.pageSize')">{{ sizeOf(event.stations[i]) }}</span>
            </button>
                </template>
                <span v-if="dragId && dragId !== event.stations[g.main].id" class="branch-drop">⏳ {{ t("flow.dropBranch") }}</span>
              </div>
            </div>
            <span
              class="link"
              :class="{ on: dropAt === `l${event.stations[g.main].id}` }"
              @dragover.prevent="dropAt = `l${event.stations[g.main].id}`"
              @drop.prevent="dropOnRoute(event.stations[g.main])"
            >
              <span class="arrow">{{ lang === "he" ? "←" : "→" }}</span>
              <span v-if="dragId" class="route-drop">{{ t("flow.dropRoute") }}</span>
              <span v-else-if="event.stations[g.main].opens" class="opens">{{ event.stations[g.main].opens }}</span>
            </span>
            </div>
          </template>
          <span class="step end" :class="{ over: dropAt === 'end' }" @dragover.prevent="dropAt = 'end'" @drop.prevent="dropOnRoute(null)">🏁</span>
        </div>
        <p class="hint drag-hint">{{ t("flow.dragHint") }}</p>
        <ul v-if="problems.length" class="problems">
          <li v-for="(p, j) in problems" :key="j" :class="p.level">
            <b>{{ t("ev.station", { n: p.n }) }}:</b> {{ t("problem." + p.code, p) }}
            <button v-if="p.code === 'flow-no-answer' && p.message" class="use-message" @click="useMessage(p.i)">{{ t("flow.useMessage") }}</button>
          </li>
        </ul>
        <p v-else class="all-good">✓ {{ t("flow.allGood") }}</p>
        <div class="try-row">
          <button class="primary" :disabled="tryBusy" @click="tryGame">{{ tryBusy ? tryStatus || "…" : "▶ " + t("flow.tryGame") }}</button>
          <span class="hint">{{ t("flow.tryGameHint") }}</span>
        </div>
        <div v-if="phoneTry" class="phone-try">
          <svg v-if="phoneTry.qr" :viewBox="`0 0 ${phoneTry.qr.size} ${phoneTry.qr.size}`" shape-rendering="crispEdges" role="img" :aria-label="t('flow.tryPhone')">
            <rect :width="phoneTry.qr.size" :height="phoneTry.qr.size" fill="#fff" />
            <path :d="phoneTry.qr.path" fill="#000" />
          </svg>
          <div>
            <b>📱 {{ t("flow.tryPhone") }}</b>
            <p class="hint">{{ phoneTry.making ? t("flow.tryPhoneMaking") : phoneTry.short ? t("flow.tryPhoneShort", { min: TRY_MINUTES }) : t("flow.tryPhoneLong") }}</p>
            <button :disabled="phoneTry.making" @click="copyPhoneTry">{{ phoneTry.copied ? t("flow.tryCopied") : t("flow.tryCopy") }}</button>
          </div>
        </div>
      </section>

      <nav class="steps" role="tablist" :aria-label="t('step.heading')">
        <button
          v-for="(sp, k) in steps"
          :key="sp.id"
          role="tab"
          class="step-btn"
          :aria-selected="tab === sp.id"
          :class="{ active: tab === sp.id, done: sp.done, optional: sp.optional }"
          @click="goStep(sp.id)"
        >
          <span class="dot" aria-hidden="true"><Check v-if="sp.done" :size="15" :stroke-width="3" /><template v-else>{{ k + 1 }}</template></span>
          <span class="step-text">
            <span class="step-name">{{ t(`flow.tab.${sp.id}`) }}</span>
            <span class="step-state">{{ sp.state }}</span>
          </span>
        </button>
      </nav>
      <p v-if="left.length" class="left"><ListTodo :size="16" aria-hidden="true" />{{ t("step.left") }} {{ left.join(" · ") }}</p>
      <p v-else-if="event.stations.length" class="left done"><PartyPopper :size="16" aria-hidden="true" />{{ t("step.allDone") }}</p>

      <section v-show="tab === 'stations'">
        <p v-if="!event.stations.length" class="none">{{ t("ev.noStations") }}</p>
        <p v-else-if="mix.phone || mix.could" class="mix">
          <span>🖨 {{ t("mix.paper", { n: mix.paper }) }}</span>
          <span>📱 {{ t("mix.phone", { n: mix.phone }) }}</span>
          <span class="hint">{{ t(mix.phone ? "mix.hint" : "mix.could", { n: mix.could }) }}</span>
        </p>
        <div v-if="event.stations.length > 1" class="fold-bar">
          <button v-if="foldedIssues.length" class="ghost small fold-issues" @click="openIssues">
            ⚠️ {{ t("ev.foldedIssues", { n: foldedIssues.length }) }}
          </button>
          <button class="ghost small" @click="foldAll(!allFolded)">
            <component :is="allFolded ? ChevronsUpDown : ChevronsDownUp" :size="15" /> {{ t(allFolded ? "ev.unfoldAll" : "ev.foldAll") }}
          </button>
        </div>
        <TransitionGroup ref="listEl" tag="ol" name="st" class="stations" :class="{ moving: !!lifted }">
          <li
            v-for="(st, i) in event.stations"
            :id="`st-${st.id}`"
            :key="st.id"
            class="station"
            :class="[flow[i]?.status, { lifted: lifted?.id === st.id, warmup: st.warmup, folded: isFolded(st) }]"
          >
            <div class="card">
              <span
                class="handle"
                :title="t('flow.drag')"
                @pointerdown="lift(i, $event)"
              ><GripVertical :size="18" /></span>
              <a v-if="!isFolded(st)" :href="`#/event/${event.id}/station/${st.id}`" class="thumb-link" :title="t('ev.edit')">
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
                  <button
                    class="ghost small icon-only fold"
                    :aria-expanded="!isFolded(st)"
                    :title="t(isFolded(st) ? 'ev.unfold' : 'ev.fold')"
                    :aria-label="t(isFolded(st) ? 'ev.unfold' : 'ev.fold')"
                    @click="toggleFold(st)"
                  ><ChevronDown :size="16" /></button>
                  <input
                    class="no"
                    type="text"
                    :value="labels[i]"
                    :title="t('ev.numberHint')"
                    :aria-label="t('ev.numberHint')"
                    @focus="$event.target.select()"
                    @keydown.enter="$event.target.blur()"
                    @change="renumber(i, $event)"
                  />
                  <input class="icon-in" type="text" v-model="st.icon" :placeholder="challengeOf(st)?.icon" :aria-label="t('gp.stIcon')" />
                  <input class="title-in" type="text" dir="auto" v-model="st.title" :placeholder="challengeOf(st)?.name[lang]" :aria-label="t('ev.title')" />
                  <span class="tools">
                    <a class="edit" :href="`#/event/${event.id}/station/${st.id}`"><Pencil :size="15" />{{ t("ev.edit") }}</a>
                    <button class="ghost small icon-only" @click="duplicateStation(event, i)" :title="t('flow.duplicate')" :aria-label="t('flow.duplicate')"><Copy :size="15" /></button>
                    <button class="ghost small icon-only" @click="moveStation(event, i, -1)" :disabled="i === 0" :title="t('ev.moveUp')" :aria-label="t('ev.moveUp')"><ArrowUp :size="15" /></button>
                    <button class="ghost small icon-only" @click="moveStation(event, i, 1)" :disabled="i === event.stations.length - 1" :title="t('ev.moveDown')" :aria-label="t('ev.moveDown')"><ArrowDown :size="15" /></button>
                    <button class="ghost small icon-only danger" @click="remove(st, i)" :title="t('ev.remove')" :aria-label="t('ev.remove')"><Trash2 :size="15" /></button>
                  </span>
                </div>
                <!-- Folded: one line, and a click opens it. -->
                <button v-if="isFolded(st)" type="button" class="sum" @click="toggleFold(st)">
                  <span class="sum-kind">{{ challengeOf(st)?.name[lang] }}</span>
                  <span v-if="st.location">📍 {{ st.location }}</span>
                  <span v-if="st.opens">{{ lang === "he" ? "←" : "→" }} {{ st.opens }}</span>
                  <span v-if="flow[i]?.issues.length" class="sum-warn" :class="flow[i].status">⚠️ {{ t("problem." + flow[i].issues[0].code, flow[i].issues[0]) }}</span>
                  <span class="sum-icons">
                    <Smartphone v-if="phoneOf(st) !== 'paper' && phoneOf(st) !== 'none'" :size="14" />
                    <Hourglass v-if="st.warmup" :size="14" />
                    <Moon v-if="st.night" :size="14" />
                    <MapPin v-if="st.arrive" :size="14" />
                    <KeyRound v-if="st.release" :size="14" />
                  </span>
                </button>
                <div v-show="!isFolded(st)" class="body">
                <div class="kind">{{ challengeOf(st)?.icon }} {{ challengeOf(st)?.name[lang] }}</div>
                <p v-if="keysIn(event.stations, st).length" class="keys-here">{{ t("lock.keysHere", { list: keysIn(event.stations, st).join(", ") }) }}</p>
                <!-- Where it is and what it opens: one row, each named by its icon (and its tooltip). -->
                <div class="fields place-row">
                  <label :title="t('ev.location')"><span aria-hidden="true">📍</span><input type="text" dir="auto" v-model="st.location" :placeholder="t('ev.locationPlaceholder')" :aria-label="t('ev.location')" /></label>
                  <label :title="t('ev.opens')"><span aria-hidden="true">🔓</span><input type="text" dir="auto" v-model="st.opens" :placeholder="t('ev.opensPlaceholder')" :aria-label="t('ev.opens')" /></label>
                </div>
                <!-- How the station plays: one row of chips, the full story in each one's tooltip. -->
                <div class="opt-chips">
                  <label v-if="phoneOf(st) !== 'none'" class="opt-chip" :data-tip="`${t('mix.toggle')}: ${t('mix.toggleHint')}`" :aria-label="t('mix.toggle')">
                    <input type="checkbox" :checked="phoneOf(st) !== 'paper'" @change="setPhone(st, $event.target.checked)" />
                    <Smartphone :size="15" /> {{ t("ev.chip.phone") }}
                  </label>
                  <label class="opt-chip" :data-tip="`${t('ev.warmup')}: ${t('ev.warmupHint')}`" :aria-label="t('ev.warmup')">
                    <input type="checkbox" v-model="st.warmup" />
                    <Hourglass :size="15" /> {{ t("ev.chip.warmup") }}
                  </label>
                  <label class="opt-chip" :data-tip="`${t('ev.night')}: ${t('ev.nightHint')}`" :aria-label="t('ev.night')">
                    <input type="checkbox" v-model="st.night" />
                    <Moon :size="15" /> {{ t("ev.chip.night") }}
                  </label>
                  <label class="opt-chip" :data-tip="`${t('arrive.toggle')}: ${t('arrive.hint')}`" :aria-label="t('arrive.toggle')">
                    <input type="checkbox" v-model="st.arrive" @change="st.arrive && (st.release = false)" />
                    <MapPin :size="15" /> {{ t("ev.chip.arrive") }}
                  </label>
                  <label class="opt-chip" :data-tip="`${t('release.toggle')}: ${t('release.hint')}`" :aria-label="t('release.toggle')">
                    <input type="checkbox" v-model="st.release" @change="releaseOn(st)" />
                    <KeyRound :size="15" /> {{ t("ev.chip.release") }}
                  </label>
                </div>
                <p v-if="phoneOf(st) === 'stays'" class="stays">📱 {{ t("mix.stays") }}</p>
                <GpsPlace v-if="st.arrive" :station="st" mode="arrive" />
                <div v-if="st.release" class="release">
                  <span>{{ t("release.code") }}: <b class="release-code" dir="ltr">{{ st.releaseCode }}</b></span>
                  <button class="ghost small" @click="st.releaseCode = newReleaseCode()">{{ t("release.new") }}</button>
                  <p v-if="!st.nfc" class="hint">{{ t("release.how") }}</p>
                  <label class="tag-opt">
                    <input type="checkbox" v-model="st.nfc" /> 📶 {{ t("nfc.toggle") }}
                  </label>
                  <template v-if="st.nfc">
                    <button v-if="nfcOn" class="ghost small" :disabled="nfcBusy === st.id" @click="writeNfc(st, i)">
                      {{ nfcBusy === st.id ? t("nfc.hold") : t("nfc.write") }}
                    </button>
                    <button class="ghost small" @click="copyNfc(st, i)">{{ t("nfc.copy") }}</button>
                    <span v-if="nfcSaid[st.id]" class="tag-said" role="status">{{ t(nfcSaid[st.id]) }}</span>
                    <p class="hint">{{ t("nfc.how") }}</p>
                    <div class="placed">
                      <b>{{ t("nfc.placed") }}</b>
                      <ul v-if="st.nfcTags?.length">
                        <li v-for="(tag, k) in st.nfcTags" :key="tag.key">
                          <input v-model="tag.label" dir="auto" :aria-label="t('nfc.label')" :placeholder="t('nfc.label')" />
                          <a v-if="tag.links?.[0]" :href="tag.links[0]" target="_blank" rel="noopener" class="tag-link" dir="ltr">{{ tag.links[0].replace(/^https?:\/\//, "") }}</a>
                          <button class="ghost small" :aria-label="t('nfc.drop')" :title="t('nfc.drop')" @click="dropTag(st, k)"><Trash2 :size="14" /></button>
                        </li>
                      </ul>
                      <select v-if="tagChoices(st).length" class="tag-pick" :aria-label="t('nfc.pick')" @change="pickTag(st, $event.target.value); $event.target.value = ''">
                        <option value="">{{ t("nfc.pick") }}</option>
                        <option v-for="tag in tagChoices(st)" :key="tag.key" :value="tag.key">{{ nameOf(tag) }}</option>
                      </select>
                      <button v-if="nfcOn" class="ghost small" :disabled="nfcBusy === `read-${st.id}`" @click="readNfc(st)">
                        {{ nfcBusy === `read-${st.id}` ? t("nfc.holdRead") : t("nfc.read") }}
                      </button>
                      <p class="hint">{{ t(nfcOn ? "nfc.placedHow" : "nfc.placedAndroid") }}</p>
                    </div>
                  </template>
                </div>
                <div v-if="huntPlan(st)" class="release hunt-tags">
                  <b>📶 {{ t("hunt.tags") }}</b>
                  <ul class="hunt-list">
                    <li v-for="pc in huntPlan(st).pieces" :key="pc.k">
                      <span class="hunt-piece" dir="ltr">{{ pc.mark }} = <b>{{ pc.value }}</b></span>
                      <button v-if="nfcOn" class="ghost small" :disabled="!!nfcBusy" @click="writePiece(st, i, pc.k)">
                        {{ nfcBusy === `w-${st.id}-${pc.k}` ? t("nfc.hold") : t("nfc.write") }}
                      </button>
                      <button class="ghost small" @click="copyPiece(st, i, pc.k)">{{ t("hunt.copy") }}</button>
                      <button v-if="nfcOn" class="ghost small" :disabled="!!nfcBusy" @click="readPieceTag(st, pc.k)">
                        {{ nfcBusy === `r-${st.id}-${pc.k}` ? t("nfc.holdRead") : t("hunt.read") }}
                      </button>
                      <select v-if="tagChoices(st).length" class="tag-pick" :aria-label="t('nfc.pick')" @change="pickPieceTag(st, pc.k, $event.target.value); $event.target.value = ''">
                        <option value="">{{ t("nfc.pick") }}</option>
                        <option v-for="tag in tagChoices(st)" :key="tag.key" :value="tag.key">{{ nameOf(tag) }}</option>
                      </select>
                      <span v-for="(tag, j) in pieceOf(st, pc.k).tags || []" :key="tag.key" class="hunt-placed">
                        📍 {{ tag.label }}
                        <button class="ghost small" :aria-label="t('nfc.drop')" :title="t('nfc.drop')" @click="dropPieceTag(st, pc.k, j)"><Trash2 :size="13" /></button>
                      </span>
                      <span v-if="nfcSaid[`${st.id}.${pc.k}`]" class="tag-said" role="status">{{ t(nfcSaid[`${st.id}.${pc.k}`]) }}</span>
                    </li>
                  </ul>
                  <p class="hint">{{ t(nfcOn ? "hunt.how" : "hunt.howCopy") }}</p>
                </div>
                <!-- The drawers side by side on one line; an open one takes the row below. -->
                <div class="drawers">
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
                              {{ t("lock.keyAtStation", { n: labels[k], title: x.title }) }}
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
                        <label>
                          <span>{{ t("gp.stAnswer") }}</span><input type="text" dir="auto" v-model="st.answer" :placeholder="t('flow.answerPh')" />
                          <button v-if="messageForAnswer(i)" type="button" class="use-message" :title="messageForAnswer(i)" @click="useMessage(i)">{{ t("flow.useMessage") }}</button>
                        </label>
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
                    <select :value="method[st.id] || st.codeRule || 'keypad'" @change="method[st.id] = $event.target.value" :aria-label="t('lc.method')">
                      <option v-for="m in METHODS" :key="m" :value="m">{{ t(`lc.m.${m}`) }}</option>
                    </select>
                    <button @click="codeFromAnswer(st)" :disabled="!st.answer">⚿ {{ t("flow.makeCode") }}</button>
                  </div>
                  <div v-if="st.codeRule && ruleHolds(st)" class="rule-note">
                    <label class="check">
                      <input type="checkbox" :checked="st.ruleCard !== false" @change="st.ruleCard = $event.target.checked" />
                      🧩 {{ t("rule.card", { how: t(`lc.m.${st.codeRule}`) }) }}
                    </label>
                    <p class="hint">{{ t(st.ruleCard !== false ? "rule.cardHint" : "rule.noCardHint") }}</p>
                  </div>
                  <p v-else-if="st.codeRule && st.code" class="rule-note warn">⚠️ {{ t("rule.stale", { how: t(`lc.m.${st.codeRule}`) }) }}</p>
                  <label><span>{{ t("gp.stHints") }}</span><textarea dir="auto" rows="2" v-model="st.hints" /></label>
                </details>
                </div>
                </div>
              </div>
            </div>
          </li>
        </TransitionGroup>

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
        <div class="next-step"><button class="primary" @click="goStep('print')">{{ t("step.next", { name: t("flow.tab.print") }) }} <component :is="lang === 'he' ? ArrowLeft : ArrowRight" :size="16" /></button></div>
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
        <label v-if="mix?.phone" class="check"><input type="checkbox" v-model="event.phonePages" /> 📱 {{ t("mix.printSpare", { n: mix.phone }) }}</label>
        <div class="row">
          <a class="button primary" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/players`"><Printer :size="16" />{{ t("ev.printPlayers") }}</a>
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/gm`"><Printer :size="16" />{{ t("ev.printGm") }}</a>
        </div>
        <div class="row">
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/day`"><ClipboardList :size="16" />{{ t("ev.printDay") }}</a>
          <a class="button" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/labels`"><Tag :size="16" />{{ t("ev.printLabels") }}</a>
        </div>
        <h3 class="extras-head">{{ t("ev.extras") }}</h3>
        <p class="hint">{{ t("ev.extrasHint") }}</p>
        <div class="row">
          <label class="story-pick">
            {{ t("ev.story") }}
            <select v-model="event.story">
              <option :value="undefined">{{ t("ev.storyOff") }}</option>
              <option v-for="st in STORIES" :key="st.id" :value="st.id">{{ st.icon }} {{ storyIn(st).title }}</option>
            </select>
          </label>
          <a class="button" :class="{ disabled: !event.story }" :href="`#/event/${event.id}/print/story`"><BookOpen :size="16" />{{ t("ev.storyCard") }}</a>
          <a class="button" :href="`#/event/${event.id}/print/certificate`"><Award :size="16" />{{ t("ev.certificate") }}</a>
        </div>
        <p v-if="event.story" class="hint">{{ t("ev.storyIntro") }}</p>
        <p class="hint">{{ t("ev.printMoreHint") }}</p>
        <div class="row all">
          <a class="button primary" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/print/all`"><Printer :size="16" />{{ t("ev.printAll") }}</a>
          <span class="hint">{{ t("ev.printAllHint") }}</span>
        </div>
        <div class="next-step"><button class="primary" @click="goStep('web')">{{ t("step.next", { name: t("flow.tab.web") }) }} <component :is="lang === 'he' ? ArrowLeft : ArrowRight" :size="16" /></button></div>
      </section>

      <section v-show="tab === 'web'" class="pane">
        <PublishPanel :event="event" />
        <OrganisersPanel :event="event" />
        <PlayPanel :event="event" />
        <LivePanel :event="event" @try="tryGame" />
        <PlaytestsPanel :event="event" />
        <div class="web-page">
          <h3>🌐 {{ t("gp.nav") }}</h3>
          <p class="hint">{{ t("gp.openHint") }}</p>
          <div><a class="button" :href="`#/event/${event.id}/page`">{{ t("gp.open") }}</a></div>
        </div>
        <div class="next-step"><button class="primary" @click="goStep('share')">{{ t("step.next", { name: t("flow.tab.share") }) }} <component :is="lang === 'he' ? ArrowLeft : ArrowRight" :size="16" /></button></div>
      </section>

      <section v-show="tab === 'share'" class="pane">
        <p class="hint">{{ t("ev.shareEventHint") }}</p>
        <div class="row">
          <button @click="share"><Download :size="16" />{{ t("ev.shareButton") }}</button>
          <button @click="copyEvent"><Copy :size="16" />{{ t("flow.duplicateEvent") }}</button>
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
.release {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin: 2px 0 8px;
  padding-inline-start: 26px;
}
.release .hint {
  flex-basis: 100%;
  margin: 0;
}
.tag-opt {
  flex-basis: 100%;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  margin: 0;
  font-size: inherit;
  font-weight: 600;
  text-align: start;
}
.tag-opt input {
  width: auto;
  margin: 0;
  accent-color: var(--rock);
}
.placed {
  flex-basis: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed var(--line, #ddd);
}
.placed ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  width: 100%;
}
.placed li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}
.placed li input {
  flex: 1 1 180px;
  min-width: 0;
  padding: 6px 10px;
  border: 1px solid var(--line, #d9d2c7);
  border-radius: 8px;
  font: inherit;
  background: var(--paper, #fff);
  color: inherit;
}
.tag-link {
  font-size: 0.85em;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.placed .hint {
  margin: 0;
}
.hunt-tags > b {
  flex-basis: 100%;
}
.hunt-list {
  flex-basis: 100%;
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.hunt-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}
.hunt-piece {
  min-width: 64px;
  font-size: 1.1em;
}
.hunt-placed {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.9em;
}
.tag-pick {
  width: auto;
  max-width: 240px;
  padding: 4px 8px;
  font-size: 14px;
}
.tag-said {
  font-weight: 600;
  color: var(--rock);
}
.release-code {
  font: 700 17px ui-monospace, Menlo, monospace;
  letter-spacing: 0.12em;
  color: var(--rock);
}
.rule-note {
  margin: 6px 0;
  font-size: 14px;
}
.rule-note .hint {
  margin: 2px 0 0;
}
.rule-note.warn {
  color: var(--warn, #92400e);
}
.mix {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  align-items: baseline;
  margin: 0 0 12px;
  font-weight: 600;
}
.mix .hint {
  flex-basis: 100%;
  font-weight: 400;
}
.stays {
  color: var(--muted);
  font-size: 12px;
}
.opt-chips + .stays {
  margin: 0 0 4px;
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
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6px;
  row-gap: 14px;
  padding-bottom: 4px;
}
/* A main station and the warm-ups hanging below it. */
.node {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.branch {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-inline-start: 12px;
  padding-inline-start: 10px;
  border-inline-start: 2px dashed var(--copper);
}
.branch:empty {
  display: none;
}
.step.warm {
  border-style: dashed;
  max-width: 170px;
  padding-block: 4px;
}
.step.warm .no {
  background: var(--copper);
}
.step[draggable="true"] {
  cursor: grab;
}
.step.dragged {
  opacity: 0.4;
}
.step.over {
  outline: 2px solid var(--copper);
  outline-offset: 2px;
}
.branch-drop {
  padding: 4px 8px;
  border: 1.5px dashed var(--border);
  border-radius: 8px;
  color: var(--muted);
  font-size: 11px;
  white-space: nowrap;
}
.branch.on .branch-drop {
  border-color: var(--copper);
  color: var(--copper);
  background: var(--tint);
}
/* While dragging, each arrow takes a station onto the route there. */
.route-drop {
  padding: 3px 6px;
  border: 1.5px dashed var(--border);
  border-radius: 8px;
  white-space: nowrap;
}
.link.on .route-drop {
  border-color: var(--copper);
  color: var(--copper);
  background: var(--tint);
}
.drag-hint {
  margin: 6px 0 0;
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
  min-width: 22px;
  padding: 0 4px;
  box-sizing: border-box;
  height: 22px;
  border-radius: 11px;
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
/* The printed page's size, as a small tab at the end. */
.step .size {
  flex: none;
  margin-inline-start: auto;
  padding: 1px 5px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  background: color-mix(in srgb, var(--muted) 12%, transparent);
  white-space: nowrap;
  direction: ltr;
}
.link {
  flex: none;
  margin-top: 6px;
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
.use-message {
  margin-inline-start: 6px;
  padding: 1px 8px;
  font-size: 12px;
}
label .use-message {
  margin: 4px 0 0;
  align-self: flex-start;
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

/* The four steps */
.steps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0;
  margin: 18px 0 8px;
  counter-reset: step;
}
.step-btn {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px 12px;
  background: none;
  border: 0;
  border-bottom: 3px solid var(--border);
  border-radius: 0;
  text-align: start;
  color: var(--muted);
}
.step-btn:hover:not(:disabled) {
  background: var(--tint);
}
.step-btn.active {
  color: var(--rock);
  border-bottom-color: var(--copper);
}
.step-btn .dot {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid var(--border);
  background: var(--bg-card);
  font-weight: 800;
  font-size: 13px;
}
.step-btn .dot .lucide {
  margin: 0;
}
.step-btn.active .dot {
  border-color: var(--copper);
  color: var(--copper);
}
.step-btn.done .dot {
  border-color: var(--ok);
  background: var(--ok);
  color: #fff;
}
.step-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.step-name {
  font-weight: 700;
  font-size: var(--fs-md);
}
.step-state {
  font-size: var(--fs-xs);
  font-weight: 400;
  color: var(--muted);
  line-height: 1.35;
}
.step-btn.optional .dot {
  border-style: dashed;
}
.left {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 14px;
  padding: 8px 12px;
  border-radius: var(--r-md);
  background: var(--warn-bg);
  font-size: var(--fs-sm);
}
.left.done {
  background: var(--ok-bg);
  color: var(--ok);
  font-weight: 600;
}
.next-step {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}
.next-step button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
@media (max-width: 700px) {
  .steps {
    grid-template-columns: repeat(2, 1fr);
  }
  .step-state {
    display: none;
  }
}
.pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Station cards */
.stations {
  position: relative;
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
/* A warm-up: a side branch off the route, opening with the station before it. */
.station.warmup {
  position: relative;
  margin-inline-start: 34px;
  border-style: dashed;
  border-inline-start: 4px solid var(--copper);
}
.station.warmup::before {
  content: "🔸";
  position: absolute;
  inset-inline-start: -30px;
  top: 14px;
  font-size: 14px;
}
.station.warmup::after {
  content: "";
  position: absolute;
  inset-inline-start: -22px;
  top: -10px;
  width: 2px;
  height: 22px;
  border-inline-start: 2px dashed var(--copper);
}
/* A station picked up: above the others, following the pointer. */
.station.lifted {
  position: relative;
  z-index: 3;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.22), 0 0 0 2px var(--copper);
  transition: none !important;
}
.st-move {
  transition: transform 0.2s ease;
}
.stations.moving {
  user-select: none;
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
  touch-action: none;
  padding: 4px 2px;
  border-radius: 6px;
}
.handle:hover {
  color: var(--ink);
  background: var(--tint);
}
.lifted .handle {
  cursor: grabbing;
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
/* Folding: the arrow turns, and a folded card is one line. */
.head .fold {
  flex: none;
  padding: 2px;
  color: var(--muted);
}
.head .fold .lucide {
  transition: transform 0.15s;
}
.station.folded .head .fold .lucide {
  transform: rotate(-90deg); /* points on, the way the page reads */
}
[dir="rtl"] .station.folded .head .fold .lucide {
  transform: rotate(90deg);
}
.body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.station.folded {
  padding-block: 8px;
}
.sum {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: 13px;
  text-align: start;
  cursor: pointer;
}
.sum:hover {
  color: var(--rock);
}
.sum-kind {
  font-weight: 600;
}
.sum-icons {
  display: inline-flex;
  gap: 6px;
  color: var(--copper);
}
.fold-issues {
  color: var(--warn);
  margin-inline-end: auto;
}
.sum-warn {
  color: var(--warn);
}
.sum-warn.error {
  color: var(--err);
}
.fold-bar {
  display: flex;
  justify-content: flex-end;
  margin: 0 0 6px;
}
.head .no {
  flex: none;
  width: 30px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 13px;
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  text-align: center;
  font: inherit;
  font-weight: 700;
  font-size: 13px;
  cursor: text;
}
.head .no:focus {
  outline: 2px solid var(--copper);
  background: var(--panel);
  color: var(--ink);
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
  border-color: transparent;
  color: var(--muted);
}
.tools button:hover:not(:disabled) {
  color: var(--rock);
}
.tools button.danger:hover:not(:disabled) {
  color: var(--err);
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
.drawers {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 22px;
  border-top: 1px dashed var(--border);
  padding-top: 8px;
}
.drawers > details[open] {
  flex-basis: 100%;
  order: 1;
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
  align-items: flex-end;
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
.phone-try {
  display: flex;
  gap: 0.9rem;
  align-items: center;
  margin-top: 0.6rem;
  padding: 0.6rem 0.8rem;
  border: 1px dashed var(--border, #ccc);
  border-radius: 0.6rem;
}
.phone-try svg {
  width: 7.5rem;
  height: 7.5rem;
  flex-shrink: 0;
}
.phone-try .hint {
  margin: 0.25rem 0 0.5rem;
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
/* The place and what it opens: icon and field side by side. */
.place-row label {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  font-size: 15px;
}
.place-row input {
  min-width: 0;
}
/* A station and the arrow after it wrap together. */
.hop {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}
</style>
