<script setup>
// An event's web pages: a public page about the game and a sealed organisers'
// page, made from the event's stations and the fields below, published to the
// games' site like the rest of the game, or downloaded as two HTML files.
import { computed, ref, watchEffect } from "vue";
import "./messages.js";
import "./pageMessages.js";
import { CHALLENGES } from "../challenges.js";
import { lang, t, LANGS } from "../i18n.js";
import { THEMES } from "../theme.js";
import { findEvent, settingsOf } from "./events.js";
import { eventLabels } from "../play/route.js";
import { buildOrganiserPage, buildPublicPage, challengeLookup, fileNames, pageDefaults, pageProblems } from "./gamepage.js";
import { SITE } from "../publish/github.js";
import { sealedPage } from "./seal.js";
import { WHERE } from "../publish/entry.js";
import PublishPanel from "./PublishPanel.vue";

const props = defineProps({ eventId: { type: String, required: true } });
const event = computed(() => findEvent(props.eventId));
const stLabels = computed(() => eventLabels(event.value, lang.value));

// The page's fields live on the event, so they travel with its sharing file.
watchEffect(() => {
  const ev = event.value;
  if (ev && !ev.page) ev.page = { ...pageDefaults(lang.value), title: ev.name };
  else if (ev) for (const [k, v] of Object.entries(pageDefaults(lang.value))) if (!(k in ev.page)) ev.page[k] = v;
});

const page = computed(() => event.value?.page);
const nameOf = (type) => CHALLENGES.find((c) => c.id === type)?.name[page.value?.lang || "he"] || "";
const names = computed(() => (event.value ? fileNames(event.value) : {}));
const hasPass = computed(() => !!page.value?.passphrase?.trim());

const tab = ref("public");
// The preview is a frame with no address of its own: it finds the fonts here.
const here = new URL("./", location.href).href;
const preview = computed(() => {
  if (!page.value) return "";
  return tab.value === "public"
    ? buildPublicPage(event.value, {
        ...names.value,
        root: here,
        withOrganisers: hasPass.value,
        gallery: SITE,
        challengeOf: challengeLookup(CHALLENGES, page.value.lang || "he"),
      })
    : buildOrganiserPage(event.value, { nameOf, ...names.value, root: here, settingsOf: settingsOf(event.value) });
});
const problems = computed(() => (event.value?.page ? pageProblems(event.value) : []));

function download(html, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function downloadPublic() {
  download(buildPublicPage(event.value, { ...names.value, withOrganisers: hasPass.value }), names.value.publicFile);
}
const sealing = ref(false);
async function downloadOrganisers() {
  sealing.value = true;
  try {
    const plain = buildOrganiserPage(event.value, { nameOf, ...names.value, settingsOf: settingsOf(event.value) });
    const title = `${page.value.title || event.value.name} – ${({ he: "דף המארגנים", es: "Página de los organizadores" })[page.value.lang] || "Organisers' page"}`;
    download(await sealedPage(plain, page.value.passphrase.trim(), title), names.value.organiserFile);
  } finally {
    sealing.value = false;
  }
}
</script>

<template>
  <main class="game-page">
    <p v-if="!event" class="none">{{ t("ev.notFound") }} <a href="#/events">{{ t("ev.backToEvents") }}</a></p>
    <template v-else-if="page">
      <div class="form">
        <div>
          <h1>{{ t("gp.heading") }}</h1>
          <p class="hint">{{ t("gp.lead") }}</p>
        </div>

        <section>
          <h2>{{ t("gp.secPage") }}</h2>
          <div class="two">
            <label>
              <span>{{ t("gp.lang") }}</span>
              <select v-model="page.lang">
                <option v-for="(info, code) in LANGS" :key="code" :value="code">{{ info.name }}</option>
              </select>
            </label>
            <label>
              <span>{{ t("gp.theme") }}</span>
              <select v-model="page.theme">
                <option v-for="(info, id) in THEMES" :key="id" :value="id">{{ info[lang] }}</option>
              </select>
            </label>
          </div>
          <label>
            <span>{{ t("gp.where") }}</span>
            <select v-model="page.where">
              <option v-for="w in WHERE" :key="w" :value="w">{{ t(`gp.where.${w || "unsaid"}`) }}</option>
            </select>
          </label>
          <label><span>{{ t("gp.title") }}</span><input type="text" dir="auto" v-model="page.title" /></label>
          <label><span>{{ t("gp.badge") }}</span><input type="text" dir="auto" v-model="page.badge" :placeholder="t('gp.badgePh')" /></label>
          <label><span>{{ t("gp.lead2") }}</span><textarea dir="auto" rows="4" v-model="page.lead" :placeholder="t('gp.leadPh')" /></label>
          <label><span>{{ t("gp.facts") }}</span><textarea dir="auto" rows="3" v-model="page.facts" :placeholder="t('gp.factsPh')" /></label>
          <label><span>{{ t("gp.howSub") }}</span><input type="text" dir="auto" v-model="page.howSub" :placeholder="t('gp.howSubPh')" /></label>
          <label><span>{{ t("gp.cards") }}</span><textarea dir="auto" rows="3" v-model="page.cards" :placeholder="t('gp.cardsPh')" /></label>
          <label class="check"><input type="checkbox" v-model="page.showStations" /> {{ t("gp.showStations") }}</label>
          <label class="check"><input type="checkbox" v-model="page.showLength" /> {{ t("gp.showLength") }}</label>
          <label><span>{{ t("gp.bring") }}</span><textarea dir="auto" rows="3" v-model="page.bring" :placeholder="t('gp.bringPh')" /></label>
          <label><span>{{ t("gp.safety") }}</span><textarea dir="auto" rows="2" v-model="page.safety" :placeholder="t('gp.safetyPh')" /></label>
          <label><span>{{ t("gp.links") }}</span><textarea dir="auto" rows="2" v-model="page.links" :placeholder="t('gp.linksPh')" /></label>
        </section>

        <section>
          <h2>{{ t("gp.secStations") }}</h2>
          <p v-if="!event.stations.length" class="hint">{{ t("gp.noStations") }}</p>
          <div v-for="(st, i) in event.stations" :key="st.id" class="station">
            <div class="head">
              <span class="no">{{ stLabels[i] }}</span>
              <input class="icon-in" type="text" v-model="st.icon" placeholder="🔒" :aria-label="t('gp.stIcon')" />
              <input class="title-in" type="text" dir="auto" v-model="st.title" :placeholder="nameOf(st.type)" :aria-label="t('ev.title')" />
              <a class="edit" :href="`#/event/${event.id}/station/${st.id}`" :title="t('gp.stFromTool')">✎</a>
            </div>
            <div class="two">
              <label><span>{{ t("ev.location") }}</span><input type="text" dir="auto" v-model="st.location" /></label>
              <label><span>{{ t("ev.opens") }}</span><input type="text" dir="auto" v-model="st.opens" /></label>
            </div>
            <label><span>{{ t("gp.stTeaser") }}</span><input type="text" dir="auto" v-model="st.teaser" :placeholder="t('gp.stTeaserPh')" /></label>
            <div class="two">
              <label><span>{{ t("gp.stAnswer") }}</span><input type="text" dir="auto" v-model="st.answer" /></label>
              <label><span>{{ t("gp.stCode") }}</span><input type="text" dir="ltr" class="mono" v-model="st.code" /></label>
            </div>
            <label><span>{{ t("gp.stHints") }}</span><textarea dir="auto" rows="2" v-model="st.hints" /></label>
            <label><span>{{ t("gp.stNotes") }}</span><textarea dir="auto" rows="2" v-model="st.gmNotes" /></label>
          </div>
        </section>

        <section>
          <h2>{{ t("gp.secOrg") }}</h2>
          <label><span>{{ t("gp.prep") }}</span><textarea dir="auto" rows="3" v-model="page.prep" :placeholder="t('gp.prepPh')" /></label>
          <label><span>{{ t("gp.timeline") }}</span><textarea dir="auto" rows="3" v-model="page.timeline" :placeholder="t('gp.timelinePh')" /></label>
          <label><span>{{ t("gp.notes") }}</span><textarea dir="auto" rows="3" v-model="page.notes" /></label>
          <label>
            <span>{{ t("gp.pass") }}</span>
            <input type="text" dir="ltr" autocomplete="off" v-model="page.passphrase" />
            <small class="hint">{{ t("gp.passHint") }}</small>
          </label>
          <label v-if="hasPass">
            <span>{{ t("gp.orgText") }}</span>
            <textarea dir="auto" rows="2" v-model="page.orgText" :placeholder="t('gp.orgTextPh')" />
          </label>
        </section>

        <section>
          <h2>{{ t("gp.secFiles") }}</h2>
          <div v-if="problems.length" class="status warn">
            <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
          </div>
          <PublishPanel :event="event" />
          <details class="files">
            <summary>{{ t("gp.downloadInstead") }}</summary>
            <label>
              <span>{{ t("gp.fileName") }}</span>
              <input type="text" dir="ltr" v-model="page.fileName" :placeholder="names.publicFile" />
              <small class="hint">{{ t("gp.fileNameHint") }}</small>
            </label>
            <div class="buttons">
              <button @click="downloadPublic">{{ t("gp.downloadPublic", { name: names.publicFile }) }}</button>
              <button v-if="hasPass" @click="downloadOrganisers" :disabled="sealing">
                {{ sealing ? t("gp.sealing") : t("gp.downloadOrg", { name: names.organiserFile }) }}
              </button>
            </div>
            <p class="hint">{{ t("gp.whereTo") }}</p>
          </details>
          <p class="hint">{{ t("gp.privacy") }}</p>
        </section>
      </div>

      <aside class="preview">
        <div class="tabs">
          <strong>{{ t("gp.preview") }}</strong>
          <button :class="{ active: tab === 'public' }" @click="tab = 'public'">{{ t("gp.previewPublic") }}</button>
          <button :class="{ active: tab === 'org' }" @click="tab = 'org'">{{ t("gp.previewOrg") }}</button>
        </div>
        <iframe :srcdoc="preview" sandbox="allow-same-origin" :title="t('gp.preview')" />
      </aside>
    </template>
  </main>
</template>

<style scoped>
.game-page {
  display: grid;
  grid-template-columns: minmax(380px, 560px) 1fr;
  gap: 24px;
  padding: 24px;
  align-items: start;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
h1 {
  font-size: 22px;
}
h2 {
  font-size: 17px;
  margin-bottom: 4px;
}
section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
}
label > span {
  font-size: 13px;
  font-weight: 600;
}
.check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-weight: normal;
  font-size: 14px;
}
textarea {
  min-height: 0;
  resize: vertical;
  line-height: 1.45;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.files {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.files summary {
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: var(--muted);
}
.files[open] summary {
  margin-bottom: 10px;
}
.hint,
.none {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
}
.station {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.no {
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
  width: 52px;
  text-align: center;
}
.title-in {
  flex: 1;
  font-weight: 700;
}
.edit {
  color: var(--copper);
  text-decoration: none;
  font-size: 18px;
}
.mono {
  font-family: ui-monospace, Menlo, monospace;
  letter-spacing: 0.06em;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.preview {
  position: sticky;
  top: calc(var(--bar-h, 52px) + 18px);
  height: calc(100vh - var(--bar-h, 52px) - 42px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  background: var(--panel);
}
.tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
}
.tabs strong {
  margin-inline-end: auto;
  font-size: 14px;
}
.tabs button {
  padding: 4px 12px;
  font-size: 13px;
}
.tabs button.active {
  background: var(--copper);
  color: var(--on-accent);
}
.preview iframe {
  flex: 1;
  width: 100%;
  border: 0;
  background: #fff;
}
.status p {
  margin: 0;
}
@media (max-width: 1000px) {
  .game-page {
    grid-template-columns: 1fr;
  }
  .preview {
    position: static;
    height: 80vh;
  }
}
</style>
