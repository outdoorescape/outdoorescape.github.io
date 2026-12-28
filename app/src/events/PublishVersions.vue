<script setup>
// A published game's earlier versions, from the games repository's history:
// look at one on GitHub, or put it back on the site.
import { computed, ref } from "vue";
import "./publishMessages.js";
import { lang, t } from "../i18n.js";
import { groupVersions, listCommits, versionUrl } from "../publish/github.js";
import { token } from "../publish/token.js";
import { publisher, restoreVersion } from "../publish/publisher.js";
import { gameEntry } from "../publish/entry.js";

const props = defineProps({ event: { type: Object, required: true }, slug: { type: String, required: true } });
const emit = defineEmits(["status", "restored"]);

const versions = ref(null);
const capped = ref(false);
const loading = ref(false);
const failed = ref(false);
const busy = ref(false);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const commits = await listCommits(props.slug, { token: token.value });
    capped.value = commits.length >= 100;
    versions.value = groupVersions(commits, props.slug);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
function toggled(e) {
  if (e.target.open && !versions.value && !loading.value) load();
}

const fmt = (at) => new Date(at).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB", { dateStyle: "medium", timeStyle: "short" });
// The newest version is what the site shows, unless the game was taken down.
const liveSha = computed(() => (versions.value?.[0]?.kind !== "remove" ? versions.value?.[0]?.sha : ""));

async function restore(v) {
  if (!window.confirm(t("ver.confirm", { when: fmt(v.at) }))) return;
  busy.value = true;
  emit("status", { ok: true, text: t("ver.restoring") });
  try {
    await restoreVersion(publisher.value, props.slug, v.sha, gameEntry(props.event));
    props.event.publish = { ...props.event.publish, slug: props.slug, restored: { sha: v.sha, at: v.at } };
    emit("restored");
    emit("status", { ok: true, text: t("ver.done") });
    await load();
  } catch (e) {
    emit("status", { ok: false, text: t(`pub.err.${e.code || "failed"}`) });
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <details class="versions" @toggle="toggled">
    <summary>{{ t("ver.heading") }}</summary>
    <p class="hint">{{ t("ver.lead") }}</p>
    <p v-if="loading" class="hint">{{ t("ver.loading") }}</p>
    <p v-else-if="failed" class="hint">
      {{ t("ver.error") }} <button class="link" @click="load">{{ t("ver.reload") }}</button>
    </p>
    <template v-else-if="versions">
      <p v-if="!versions.length" class="hint">{{ t("ver.none") }}</p>
      <ol>
        <li v-for="v in versions" :key="v.sha" :class="{ now: v.sha === liveSha }">
          <div class="what">
            <b>{{ fmt(v.at) }}</b>
            <span :class="['kind', v.kind]">{{ t(`ver.kind.${v.kind}`) }}<template v-if="v.from"> {{ t("ver.from", { sha: v.from }) }}</template></span>
            <span v-if="v.sha === liveSha" class="chip">{{ t("ver.now") }}</span>
            <span class="sha" dir="ltr">{{ v.sha.slice(0, 7) }}</span>
          </div>
          <div class="files">{{ t("ver.files", { list: v.files.join(" · ") }) }}</div>
          <div class="acts">
            <a :href="versionUrl(slug, v.sha)" target="_blank" rel="noopener">{{ t("ver.view") }}</a>
            <button v-if="publisher && v.kind !== 'remove' && v.sha !== liveSha" :disabled="busy" @click="restore(v)">{{ t("ver.restore") }}</button>
          </div>
        </li>
      </ol>
      <p v-if="!publisher && versions.length > 1" class="hint small">{{ t("ver.needToken") }}</p>
      <p v-if="capped" class="hint small">{{ t("ver.more") }}</p>
      <p class="hint small">
        {{ t("ver.public") }} <button class="link" :disabled="loading" @click="load">{{ t("ver.reload") }}</button>
      </p>
    </template>
  </details>
</template>

<style scoped>
.versions {
  border-top: 1px solid var(--border);
  padding-top: 10px;
}
summary {
  cursor: pointer;
  font-weight: 700;
  font-size: 14px;
}
.hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 8px 0 0;
}
.small {
  font-size: 12px;
}
ol {
  list-style: none;
  padding: 0;
  margin: 10px 0 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
li {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 12px;
  background: var(--bg);
  font-size: 14px;
}
li.now {
  border-color: #b9dcc5;
  background: #f1f8f3;
}
.what {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.kind {
  color: var(--muted);
}
.kind.remove {
  color: var(--err);
}
.kind.restore {
  color: var(--copper);
}
.chip {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e3f1e8;
  color: var(--ok);
}
.sha {
  margin-inline-start: auto;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 12px;
  color: var(--muted);
}
.files {
  font-family: ui-monospace, Menlo, monospace;
  font-size: 12px;
  color: var(--muted);
  margin-top: 2px;
  text-align: start;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-top: 6px;
  font-size: 13px;
}
.acts a {
  color: var(--copper);
}
.acts button {
  font-size: 13px;
  padding: 4px 10px;
}
.link {
  background: none;
  border: none;
  color: var(--muted);
  text-decoration: underline;
  font-size: inherit;
  padding: 0;
}
</style>
