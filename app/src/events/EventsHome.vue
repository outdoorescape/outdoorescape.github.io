<script setup>
import { toast } from "../composables/toast.js";
import { Copy, Download, FolderOpen, Sparkles, Trash2, Zap } from "lucide-vue-next";
// The list of events, and a form to start a new one.
import { computed, nextTick, onMounted, ref } from "vue";
import "./messages.js";
import "./flowMessages.js";
import DeleteEventDialog from "./DeleteEventDialog.vue";
import StorageGauge from "./StorageGauge.vue";
import MyTags from "./MyTags.vue";
import AccountBar from "../account/AccountBar.vue";
import QuickGame from "./QuickGame.vue";
import { publishGame } from "./publishGame.js";
import "./quickMessages.js";
import "./publishMessages.js";
import { publisher } from "../publish/publisher.js";
import { loadRequests } from "../publish/requests.js";
import { lang, t } from "../i18n.js";
import {
  challengeOf,
  clashes,
  createEvent,
  createFromTemplate,
  publishState,
  TEMPLATES,
  duplicateEvent,
  downloadJson,
  events,
  exportEvents,
  exportFileName,
  importEvents,
  readEventsFile,
} from "./events.js";

// start: "quick" opens the quick-game wizard, "examples" goes to the examples.
const props = defineProps({ start: { type: String, default: "" } });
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
    toast(t("ev.importBad"), { kind: "err" });
    return;
  }
  const same = clashes(list);
  const replace = same.length > 0 && confirm(t("ev.importClash", { n: same.length }));
  const r = importEvents(list, { replace });
  let text = t("ev.imported", { n: r.added + r.replaced });
  if (r.imagesDropped) text += " " + t("ev.importNoRoom", { n: r.imagesDropped });
  toast(text, { kind: r.imagesDropped ? "err" : "ok" });
}
// Most recently edited first.
const sorted = computed(() => [...events].sort((a, b) => (b.updated || 0) - (a.updated || 0)));
function when(ms) {
  if (!ms) return "";
  const loc = ({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB";
  const days = Math.round((Date.now() - ms) / 86400000);
  if (days < 7) return new Intl.RelativeTimeFormat(loc, { numeric: "auto" }).format(-days, "day");
  return new Date(ms).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" });
}
function fromTemplate(id) {
  location.hash = `#/event/${createFromTemplate(id, lang.value).id}`;
}
function copy(e) {
  duplicateEvent(e.id, t("flow.copyName", { name: e.name }));
  toast(t("ev.copiedToast", { name: e.name }));
}
// Games on the site that changed here since: republish them all in one go.
const stale = computed(() => events.filter((e) => publishState(e) === "changed"));
const republishing = ref(false);
async function republishAll() {
  const list = [...stale.value];
  if (!list.length || !confirm(t("pub.allAsk", { n: list.length, names: list.map((e) => e.name).join("\n") }))) return;
  republishing.value = true;
  const failed = [];
  for (const [k, ev] of list.entries()) {
    const head = t("pub.allWorking", { k: k + 1, n: list.length, name: ev.name });
    notice.value = { ok: true, text: head };
    try {
      await publishGame(ev, publisher.value, (text) => (notice.value = { ok: true, text: `${head} · ${text}` }));
    } catch (e) {
      failed.push(`${ev.name}: ${t(`pub.err.${e.code || "failed"}`)}`);
    }
  }
  republishing.value = false;
  notice.value = failed.length ? { ok: false, text: t("pub.allFailed", { n: list.length - failed.length, of: list.length }) + " " + failed.join(" · ") } : null;
  if (!failed.length) toast(t("pub.allDone", { n: list.length }));
}
const deleting = ref(null);
const quick = ref(false);
const templatesEl = ref(null);
function remove(event) {
  deleting.value = event;
}
const quickEl = ref(null);
onMounted(async () => {
  // Games an admin approved since: marked published.
  loadRequests();
  if (props.start === "quick") quick.value = true;
  await nextTick();
  const el = props.start === "quick" ? quickEl.value : props.start === "examples" ? templatesEl.value : null;
  el?.scrollIntoView?.({ behavior: "smooth", block: "start" });
});
</script>

<template>
  <main class="events-home">
    <h1>{{ t("ev.heading") }}</h1>
    <p class="lead">{{ t("ev.lead") }}</p>
    <AccountBar />

    <form class="create" @submit.prevent="create">
      <label for="ev-new">{{ t("ev.newName") }}</label>
      <div class="create-row">
        <input id="ev-new" type="text" dir="auto" v-model="name" :placeholder="t('ev.newPlaceholder')" />
        <button class="primary" type="submit" :disabled="!name.trim()">{{ t("ev.create") }}</button>
      </div>
    </form>

    <div class="share">
      <button class="primary" @click="quick = !quick"><Zap :size="16" />{{ t("quick.button").replace(/^\S*\s/, "") }}</button>
      <button @click="templatesEl?.scrollIntoView({ behavior: 'smooth' })"><Sparkles :size="16" />{{ t("flow.jumpTemplates").replace(/^\S*\s/, "") }}</button>
      <button class="ghost" @click="fileInput.click()"><FolderOpen :size="16" />{{ t("ev.import") }}</button>
      <button class="ghost" @click="backup" :disabled="!events.length"><Download :size="16" />{{ t("ev.backup") }}</button>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="importFile" />
      <span class="share-hint">{{ t("ev.shareHint") }}</span>
      <button v-if="publisher && stale.length" class="primary" :disabled="republishing" @click="republishAll">🚀 {{ t("pub.all", { n: stale.length }) }}</button>
      <a :class="['pub-chip', publisher ? 'on' : '']" href="#/publishing">🚀 {{ publisher ? t("pub.chipOn") : t("pub.chipOff") }}</a>
    </div>
    <div ref="quickEl" class="quick-anchor"><QuickGame v-if="quick" @close="quick = false" /></div>
    <p v-if="notice" :class="['notice', notice.ok ? 'ok' : 'bad']">{{ notice.text }}</p>

    <p v-if="!events.length" class="none">{{ t("ev.none") }}</p>
    <ul v-else class="list">
      <li v-for="e in sorted" :key="e.id">
        <a :href="`#/event/${e.id}`" class="body">
          <span class="name">{{ e.name }}</span>
          <span class="icons" aria-hidden="true">
            <span v-for="st in e.stations.slice(0, 14)" :key="st.id" class="icon">{{ st.icon || challengeOf(st)?.icon || "?" }}</span>
            <span v-if="e.stations.length > 14" class="icon more">+{{ e.stations.length - 14 }}</span>
          </span>
          <span class="meta">
            {{ t("ev.stationsCount", { n: e.stations.length }) }}
            <template v-if="e.updated"> · {{ t("flow.updated", { when: when(e.updated) }) }}</template>
            <span v-if="publishState(e) === 'changed'" class="stale"> · {{ t("pub.changed") }}</span>
            <span v-else-if="publishState(e) !== 'none'" class="live"> · 🚀 {{ t("pub.isLive") }}</span>
          </span>
        </a>
        <span class="actions">
          <a :href="`#/event/${e.id}`" class="open">{{ t("ev.open") }}</a>
          <button class="ghost small icon-only" @click="copy(e)" :title="t('flow.duplicateEvent')" :aria-label="t('flow.duplicateEvent')"><Copy :size="16" /></button>
          <button class="ghost small icon-only delete" @click="remove(e)" :title="t('ev.delete')" :aria-label="t('ev.delete')"><Trash2 :size="16" /></button>
        </span>
      </li>
    </ul>
    <StorageGauge />
    <section class="templates" ref="templatesEl">
      <h2>{{ t("flow.templates") }}</h2>
      <p class="share-hint">{{ t("flow.templatesHint") }}</p>
      <div class="template-list">
        <button v-for="id in TEMPLATES" :key="id" class="template" @click="fromTemplate(id)">
          <span class="t-icon">{{ t(`flow.tpl.${id}.icon`) }}</span>
          <strong>{{ t(`flow.tpl.${id}`) }}</strong>
          <span>{{ t(`flow.tpl.${id}.hint`) }}</span>
        </button>
      </div>
    </section>
    <MyTags />
    <DeleteEventDialog v-if="deleting" :event="deleting" @close="deleting = null" />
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
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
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
  transition: border-color 0.15s;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 12px 16px;
}
.list li:hover {
  border-color: var(--copper);
}
.body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-decoration: none;
  color: inherit;
}
.name {
  font-weight: 700;
  font-size: 17px;
  color: var(--rock);
}
.icons {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.icons .icon {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border-radius: 6px;
  background: var(--tint);
  color: var(--copper);
  font-size: 14px;
}
.icons .more {
  width: auto;
  padding: 0 6px;
  font-size: 12px;
  color: var(--muted);
}
.meta {
  color: var(--muted);
  font-size: 13px;
}
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.actions button {
  color: var(--muted);
}
.actions button.delete:hover:not(:disabled) {
  color: var(--err);
  background: var(--err-bg);
}
.templates {
  margin-top: 28px;
}
.templates h2 {
  font-size: 18px;
  margin: 0 0 4px;
}
.template-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.template {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  text-align: start;
  font: inherit;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--rock);
  cursor: pointer;
}
.template:hover {
  border-color: var(--copper);
}
.template span {
  font-size: 13px;
  color: var(--muted);
}
.template .t-icon {
  font-size: 24px;
}
.open {
  color: var(--copper);
  font-weight: 600;
  text-decoration: none;
  margin-inline-end: 6px;
}
.meta .stale {
  color: var(--warn);
  font-weight: 700;
}
.meta .live {
  color: var(--ok);
}
.pub-chip {
  font-size: 13px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--copper);
  text-decoration: none;
  white-space: nowrap;
}
.pub-chip.on {
  color: var(--ok);
}
</style>
