<script setup>
// Publishing the game to the site: its phone game, public page and sealed
// organisers' page go to the games' own site, under short addresses.
import { computed, ref, watch } from "vue";
import "./playMessages.js";
import "./publishMessages.js";
import { lang, t } from "../i18n.js";
import { challengeOf, publishState, settingsOf, stationKey } from "./events.js";
import { captureSheets, sheetStyles } from "./capture.js";
import { buildOrganiserPage, buildPublicPage, challengeLookup, locksNeeded, pageDefaults } from "./gamepage.js";
import BoxLabels from "./BoxLabels.vue";
import DaySheet from "./DaySheet.vue";
import { CHALLENGES } from "../challenges.js";
import { sealedPage } from "./seal.js";
import { buildPlay } from "../play/gamelink.js";
import DeleteEventDialog from "./DeleteEventDialog.vue";
import PublishVersions from "./PublishVersions.vue";
import { gameUrls, MAIN, PLAY, publishFiles, SITE, slugOf, unpublish } from "../publish/github.js";
import { token } from "../publish/token.js";
import { gameEntry } from "../publish/entry.js";
import { qrPath } from "../play/qr.js";

const props = defineProps({ event: { type: Object, required: true } });
watch(
  () => props.event,
  (ev) => {
    if (!ev.page) ev.page = { ...pageDefaults(lang.value), title: ev.name };
  },
  { immediate: true },
);
const FILES = ["game.json", "index.html", "organisers.html"];

const status = ref(null); // { ok, text }
const busy = ref(false);

const slug = computed(() => slugOf(props.event));
const urls = computed(() => gameUrls(props.event.publish?.slug || slug.value, PLAY));
const published = computed(() => !!props.event.publish?.slug);
const state = computed(() => publishState(props.event));
// Two codes to scan once it's live: the game's page, and the game on the phone.
const codes = computed(() =>
  published.value
    ? [
        { key: "page", icon: "🌐", label: t("pub.qrPage"), url: urls.value.page, qr: qrPath(urls.value.page) },
        { key: "play", icon: "📱", label: t("pub.qrPlay"), url: urls.value.play, qr: qrPath(urls.value.play) },
      ]
    : [],
);

const nameOf = (type) => challengeOf({ type })?.name[props.event.page?.lang || lang.value] || "";

async function publish() {
  busy.value = true;
  status.value = { ok: true, text: t("pub.working") };
  try {
    const ev = props.event;
    ev.play ||= {};
    ev.play.id ||= Math.random().toString(36).slice(2, 10);
    const page = { ...pageDefaults(lang.value), ...ev.page };
    const target = gameUrls(slug.value, PLAY);
    // The puzzle pages go in the phone game, each locked in its station's box;
    // with an organisers' page, the answer keys too, for its print pack.
    const withOrganisers = !!page.passphrase.trim();
    const sheets = [];
    const pack = [];
    const extras = {};
    let css = "";
    // The players' pages can also be printed from the public page (no answers).
    const printPublic = ev.play.printPublic !== false;
    if (ev.play.sheets !== false || withOrganisers || printPublic) {
      const roles = withOrganisers ? ["puzzle", "key"] : ["puzzle"];
      for (const [i, st] of ev.stations.entries()) {
        status.value = { ok: true, text: t("pub.copying", { n: i + 1, of: ev.stations.length }) };
        const component = challengeOf(st)?.component;
        const got = component ? await captureSheets(component, stationKey(ev.id, st.id), roles) : [];
        pack.push(got);
        if (ev.play.sheets !== false) sheets.push(got.filter((x) => !x.role || x.role === "puzzle").map(({ html, w, h }) => ({ html, w, h })));
      }
      if (pack.some((s) => s.length)) css = sheetStyles();
      // The organisers' page can print the game day's sheet and the box labels too.
      if (withOrganisers) {
        const keyOnly = async (component) => (await captureSheets(component, "", ["key"], { event: ev })).map((x) => ({ ...x, role: "key" }));
        extras.day = await keyOnly(DaySheet);
        if (locksNeeded(ev).locks.length) extras.labels = await keyOnly(BoxLabels);
        if (!css && (extras.day.length || extras.labels?.length)) css = sheetStyles();
      }
      status.value = { ok: true, text: t("pub.working") };
    }
    const built = await buildPlay(ev, { nameOf, sheets, settingsOf: settingsOf(ev) });
    const game = { v: 1, meta: built.meta, boxes: built.boxes };
    if (css && sheets.some((s) => s.length)) game.css = css;
    const files = [
      { name: "game.json", text: JSON.stringify(game) },
      {
        name: "index.html",
        text: buildPublicPage(ev, {
          root: MAIN,
          organiserFile: "organisers.html",
          withOrganisers: !!page.passphrase.trim(),
          playUrl: target.play,
          gallery: SITE,
          challengeOf: challengeLookup(CHALLENGES, page.lang),
          pack: printPublic && css ? { css, stations: pack } : null,
        }),
      },
    ];
    if (page.passphrase.trim()) {
      const plain = buildOrganiserPage(ev, { nameOf, publicFile: "./", root: MAIN, settingsOf: settingsOf(ev), pack: withOrganisers && css ? { css, stations: pack, extras } : null });
      const title = `${page.title || ev.name} – ${page.lang === "he" ? "דף המארגנים" : "Organisers' page"}`;
      files.push({ name: "organisers.html", text: await sealedPage(plain, page.passphrase.trim(), title) });
    }
    const entry = gameEntry(ev);
    // Without a passphrase there is no organisers' page: take down an old one.
    const remove = page.passphrase.trim() ? [] : ["organisers.html"];
    const changed = await publishFiles(token.value, slug.value, files, entry, { remove });
    // A game moved to a new name: take the old one down.
    if (ev.publish?.slug && ev.publish.slug !== slug.value) await unpublish(token.value, ev.publish.slug, FILES);
    ev.publish = { slug: slug.value, at: Date.now() };
    gone.value = false;
    status.value = { ok: true, text: changed.length ? t("pub.done") : t("pub.same") };
  } catch (e) {
    status.value = { ok: false, text: t(`pub.err.${e.code || "failed"}`) };
  } finally {
    busy.value = false;
  }
}

// Is a game this studio published still on the site? Someone may have
// taken it down there. (Not right after publishing: the site takes a minute
// or two to show it.)
const gone = ref(false);
async function checkLive() {
  gone.value = false;
  const pub = props.event.publish;
  if (!pub?.slug || Date.now() - (pub.at || 0) < 10 * 60 * 1000) return;
  try {
    const res = await fetch(`${SITE}${pub.slug}/game.json`, { method: "HEAD", cache: "no-store" });
    gone.value = res.status === 404 && props.event.publish?.slug === pub.slug;
  } catch {
    // offline: say nothing
  }
}
watch(() => props.event.publish?.slug, checkLive, { immediate: true });
function forget() {
  props.event.publish = null;
  gone.value = false;
  status.value = null;
}

const takingDown = ref(false);
function takeDown() {
  takingDown.value = true;
}
const fmt = (at) => (at ? new Date(at).toLocaleString(lang.value === "he" ? "he-IL" : "en-GB", { dateStyle: "medium", timeStyle: "short" }) : "");
const when = computed(() => fmt(props.event.publish?.at));
</script>

<template>
  <div class="publish">
    <div class="head">
      <h3>🚀 {{ t("pub.heading") }}</h3>
      <span :class="['chip', published && !gone ? (state === 'changed' || state === 'restored' ? 'stale' : 'on') : '']">
        {{ gone ? t("pub.gone") : !published ? t("pub.notLive") : state === "changed" ? t("pub.changed") : state === "restored" ? t("pub.restored") : t("pub.isLive") }}
      </span>
    </div>

    <template v-if="!token">
      <p class="hint">{{ t("pub.lead") }}</p>
      <div class="row">
        <a class="button primary" :href="`#/publishing/${event.id}`">{{ t("pub.connect") }}</a>
        <span class="hint small">{{ t("pub.connectHint") }}</span>
      </div>
    </template>
    <template v-else>
      <label>
        <span>{{ t("pub.address") }}</span>
        <span class="address" dir="ltr">{{ urls.page.replace(/[^/]+\/$/, "") }}<input type="text" v-model="event.page.fileName" :placeholder="slug" />/</span>
      </label>
      <label class="check">
        <input type="checkbox" :checked="event.play?.sheets !== false" @change="(event.play ||= {}).sheets = $event.target.checked" />
        <span>{{ t("pub.withSheets") }}</span>
      </label>
      <label class="check">
        <input type="checkbox" :checked="event.play?.printPublic !== false" @change="(event.play ||= {}).printPublic = $event.target.checked" />
        <span>{{ t("pub.printPublic") }}</span>
      </label>
      <p v-if="!event.page?.passphrase?.trim()" class="no-org">
        {{ t("pub.noOrganisers") }} <a :href="`#/event/${event.id}/page`">{{ t("pub.noOrganisersLink") }}</a>
      </p>
      <p v-if="published && !gone && state === 'restored'" class="stale-note">{{ t("pub.restoredText", { when: fmt(event.publish.restored.at) }) }}</p>
      <p v-else-if="published && !gone && state === 'changed'" class="stale-note">{{ t("pub.changedText") }}</p>
      <p v-else-if="published && !gone && state === 'studio'" class="hint">✨ {{ t("pub.studioNew") }}</p>
      <div class="row">
        <button class="primary" :disabled="busy" @click="publish">{{ published && !gone ? t("pub.update") : t("pub.publish") }}</button>
        <button v-if="published && !gone" :disabled="busy" @click="takeDown">{{ t("pub.remove") }}</button>
        <DeleteEventDialog v-if="takingDown" :event="event" mode="unpublish" @close="takingDown = false" @done="status = { ok: true, text: t('pub.removed') }" />
        <a class="link" href="#/publishing">{{ t("pub.settings") }}</a>
      </div>
      <div v-if="gone" class="gone">
        <p>{{ t("pub.goneText") }}</p>
        <button class="link" @click="forget">{{ t("pub.forget") }}</button>
      </div>
      <div v-else-if="published" class="live">
        <p class="hint">{{ t("pub.liveAt", { when }) }}</p>
        <ul>
          <li>🌐 <a :href="urls.page" target="_blank" rel="noopener" dir="ltr">{{ urls.page }}</a></li>
          <li>📱 <a :href="urls.play" target="_blank" rel="noopener" dir="ltr">{{ urls.play }}</a></li>
          <li v-if="event.page?.passphrase">🔐 <a :href="urls.organisers" target="_blank" rel="noopener" dir="ltr">{{ urls.organisers }}</a></li>
        </ul>
        <div class="codes">
          <a v-for="c in codes" :key="c.key" class="code" :href="c.url" target="_blank" rel="noopener">
            <svg :viewBox="`0 0 ${c.qr.size} ${c.qr.size}`" shape-rendering="crispEdges" role="img" :aria-label="c.label">
              <rect :width="c.qr.size" :height="c.qr.size" fill="#fff" />
              <path :d="c.qr.path" fill="#000" />
            </svg>
            <span>{{ c.icon }} {{ c.label }}</span>
          </a>
        </div>
        <p class="hint small">{{ t("pub.delay") }}</p>
      </div>
    </template>
    <PublishVersions v-if="published" :key="event.publish.slug" :event="event" :slug="event.publish.slug" @status="status = $event" @restored="gone = false" />
    <p v-if="status" :class="['status', status.ok ? 'ok' : 'err']">
      {{ status.text }}
      <a v-if="!status.ok" :href="`#/publishing/${event.id}`">{{ t("pub.checkSetup") }}</a>
    </p>
  </div>
</template>

<style scoped>
.publish {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 16px;
}
h3 {
  font-size: 18px;
  margin: 0;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.chip {
  font-size: 12px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--muted);
}
.chip.stale {
  background: #fdf0d5;
  border-color: #ecd09a;
  color: #8a5a00;
}
.stale-note {
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: #fdf0d5;
  color: #6b4700;
  font-size: 14px;
}
.chip.on {
  background: #e3f1e8;
  border-color: #b9dcc5;
  color: var(--ok);
}
.status a {
  color: inherit;
  font-weight: 700;
  margin-inline-start: 6px;
}
.hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}
.small {
  font-size: 12px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.row input {
  flex: 1;
  min-width: 220px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--muted);
}
.check {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: inherit;
}
.address {
  display: flex;
  align-items: center;
  gap: 2px;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 13px;
  color: var(--rock);
}
.address input {
  width: 180px;
  font: inherit;
  padding: 4px 6px;
}
.link {
  background: none;
  border: none;
  color: var(--muted);
  text-decoration: underline;
  font-size: 13px;
}
.live ul {
  list-style: none;
  padding: 0;
  margin: 6px 0;
  font-size: 14px;
  line-height: 1.8;
}
.live a {
  color: var(--copper);
  word-break: break-all;
}
.status {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 14px;
}
.status.ok {
  background: #e3f1e8;
  color: var(--ok);
}
.status.err {
  background: #fdecea;
  color: var(--err);
}
.no-org {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px dashed var(--border);
  font-size: 13px;
  color: var(--muted);
}
.codes {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 12px 0 4px;
}
.code {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #fff;
  color: var(--rock);
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
}
.code svg {
  width: 150px;
  height: 150px;
}
.gone {
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid #d9a441;
  background: #fff6e0;
  color: #5c3a06;
  font-size: 14px;
}
.gone p {
  margin: 0 0 6px;
}
</style>
