<script setup>
// Publishing the game to the site: its phone game, public page and sealed
// organisers' page go to the games' own site, under short addresses.
import { computed, ref, watch } from "vue";
import "./playMessages.js";
import "./publishMessages.js";
import { lang, t } from "../i18n.js";
import { challengeOf } from "./events.js";
import { buildOrganiserPage, buildPublicPage, pageDefaults } from "./gamepage.js";
import { sealedPage } from "./seal.js";
import { buildPlay } from "../play/gamelink.js";
import DeleteEventDialog from "./DeleteEventDialog.vue";
import { checkToken, gameUrls, MAIN, OWNER, PLAY, publishFiles, REPO, savedToken, saveToken, slugOf, tokenRemembered, unpublish } from "../publish/github.js";

const props = defineProps({ event: { type: Object, required: true } });
watch(
  () => props.event,
  (ev) => {
    if (!ev.page) ev.page = { ...pageDefaults(lang.value), title: ev.name };
  },
  { immediate: true },
);
const FILES = ["game.json", "index.html", "organisers.html"];

const token = ref(savedToken());
const tokenInput = ref("");
const remember = ref(false);
const remembered = ref(tokenRemembered());
const status = ref(null); // { ok, text }
const busy = ref(false);

const slug = computed(() => slugOf(props.event));
const urls = computed(() => gameUrls(props.event.publish?.slug || slug.value, PLAY));
const published = computed(() => !!props.event.publish?.slug);

async function useToken() {
  busy.value = true;
  status.value = null;
  try {
    await checkToken(tokenInput.value.trim());
    saveToken(tokenInput.value, { remember: remember.value });
    remembered.value = remember.value;
    token.value = tokenInput.value.trim();
    tokenInput.value = "";
    status.value = { ok: true, text: t("pub.tokenOk") };
  } catch (e) {
    status.value = { ok: false, text: t(`pub.err.${e.code || "failed"}`) };
  } finally {
    busy.value = false;
  }
}
function forgetToken() {
  saveToken("");
  remembered.value = false;
  token.value = "";
}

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
    const built = await buildPlay(ev, { nameOf });
    const files = [
      { name: "game.json", text: JSON.stringify({ v: 1, meta: built.meta, boxes: built.boxes }) },
      {
        name: "index.html",
        text: buildPublicPage(ev, {
          root: MAIN,
          organiserFile: "organisers.html",
          withOrganisers: !!page.passphrase.trim(),
          playUrl: target.play,
        }),
      },
    ];
    if (page.passphrase.trim()) {
      const plain = buildOrganiserPage(ev, { nameOf, publicFile: "./" });
      const title = `${page.title || ev.name} – ${page.lang === "he" ? "דף המארגנים" : "Organisers' page"}`;
      files.push({ name: "organisers.html", text: await sealedPage(plain, page.passphrase.trim(), title) });
    }
    const entry = { title: page.title || ev.name, lang: page.lang, theme: page.theme, stations: ev.stations.length };
    // Without a passphrase there is no organisers' page: take down an old one.
    const remove = page.passphrase.trim() ? [] : ["organisers.html"];
    const changed = await publishFiles(token.value, slug.value, files, entry, { remove });
    // A game moved to a new name: take the old one down.
    if (ev.publish?.slug && ev.publish.slug !== slug.value) await unpublish(token.value, ev.publish.slug, FILES);
    ev.publish = { slug: slug.value, at: Date.now() };
    status.value = { ok: true, text: changed.length ? t("pub.done") : t("pub.same") };
  } catch (e) {
    status.value = { ok: false, text: t(`pub.err.${e.code || "failed"}`) };
  } finally {
    busy.value = false;
  }
}

const takingDown = ref(false);
function takeDown() {
  takingDown.value = true;
}
const when = computed(() =>
  props.event.publish?.at ? new Date(props.event.publish.at).toLocaleString(lang.value === "he" ? "he-IL" : "en-GB", { dateStyle: "medium", timeStyle: "short" }) : "",
);
</script>

<template>
  <div class="publish">
    <h3>🚀 {{ t("pub.heading") }}</h3>
    <p class="hint">{{ t("pub.lead") }}</p>

    <template v-if="!token">
      <ol class="steps">
        <li>
          {{ t("pub.step1") }}
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">{{ t("pub.step1Link") }}</a>
        </li>
        <li>{{ t("pub.step2", { owner: OWNER, repo: REPO.split("/")[1] }) }}</li>
        <li>{{ t("pub.step3") }}</li>
      </ol>
      <form class="row" @submit.prevent="useToken">
        <input type="password" dir="ltr" autocomplete="off" v-model="tokenInput" :placeholder="t('pub.tokenPh')" />
        <button class="primary" :disabled="busy || !tokenInput.trim()">{{ t("pub.useToken") }}</button>
      </form>
      <label class="check">
        <input type="checkbox" v-model="remember" />
        {{ t("pub.remember") }}
      </label>
      <p class="hint small">{{ remember ? t("pub.rememberOn") : t("pub.rememberOff") }} {{ t("pub.tokenSafety") }}</p>
    </template>

    <template v-else>
      <label>
        <span>{{ t("pub.address") }}</span>
        <span class="address" dir="ltr">{{ urls.page.replace(/[^/]+\/$/, "") }}<input type="text" v-model="event.page.fileName" :placeholder="slug" />/</span>
      </label>
      <div class="row">
        <button class="primary" :disabled="busy" @click="publish">{{ published ? t("pub.update") : t("pub.publish") }}</button>
        <button v-if="published" :disabled="busy" @click="takeDown">{{ t("pub.remove") }}</button>
        <DeleteEventDialog v-if="takingDown" :event="event" mode="unpublish" @close="takingDown = false" @done="status = { ok: true, text: t('pub.removed') }" />
        <button class="link" @click="forgetToken">{{ t("pub.forget") }}</button>
        <span class="hint small">{{ remembered ? t("pub.keptHere") : t("pub.keptTab") }}</span>
      </div>
      <div v-if="published" class="live">
        <p class="hint">{{ t("pub.liveAt", { when }) }}</p>
        <ul>
          <li>🌐 <a :href="urls.page" target="_blank" rel="noopener" dir="ltr">{{ urls.page }}</a></li>
          <li>📱 <a :href="urls.play" target="_blank" rel="noopener" dir="ltr">{{ urls.play }}</a></li>
          <li v-if="event.page?.passphrase">🔐 <a :href="urls.organisers" target="_blank" rel="noopener" dir="ltr">{{ urls.organisers }}</a></li>
        </ul>
        <p class="hint small">{{ t("pub.delay") }}</p>
      </div>
    </template>
    <p v-if="status" :class="['status', status.ok ? 'ok' : 'err']">{{ status.text }}</p>
  </div>
</template>

<style scoped>
.publish {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px;
}
h3 {
  font-size: 18px;
  margin: 0;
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
.steps {
  margin: 0;
  padding-inline-start: 20px;
  font-size: 14px;
  line-height: 1.7;
}
.steps a {
  color: var(--copper);
  font-weight: 600;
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
label.check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 14px;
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
</style>
