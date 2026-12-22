<script setup>
// Setting up publishing, once per browser: a GitHub token that may write to
// the games' site, and nothing else. Reached from the events list or from an
// event's publish bar (and then it leads back there).
import { ref } from "vue";
import "../events/publishMessages.js";
import { t } from "../i18n.js";
import { findEvent } from "../events/events.js";
import { OWNER, REPO, SITE } from "./github.js";
import { connect, disconnect, remembered, token } from "./token.js";
import { publisher, VIA_SERVER } from "./publisher.js";
import { account } from "../account/account.js";

const props = defineProps({ backTo: { type: String, default: "" } });
const backEvent = props.backTo ? findEvent(props.backTo) : null;

const input = ref("");
const remember = ref(false);
const busy = ref(false);
const status = ref(null);

async function useToken() {
  busy.value = true;
  status.value = null;
  try {
    await connect(input.value, { remember: remember.value });
    input.value = "";
    status.value = { ok: true, text: t("pub.tokenOk") };
    if (backEvent) setTimeout(() => (location.hash = `#/event/${backEvent.id}`), 900);
  } catch (e) {
    status.value = { ok: false, text: t(`pub.err.${e.code || "failed"}`) };
  } finally {
    busy.value = false;
  }
}
function forget() {
  disconnect();
  status.value = null;
}
</script>

<template>
  <main class="setup">
    <h1>🚀 {{ t("pub.setupHeading") }}</h1>
    <p class="lead">{{ t("pub.setupLead") }}</p>

    <section v-if="publisher === VIA_SERVER" class="card connected">
      <p class="state">✓ {{ t("pub.viaAccount", { name: account.user.name || account.user.email }) }}</p>
      <div class="row">
        <a v-if="backEvent" class="button primary" :href="`#/event/${backEvent.id}`">{{ t("pub.backTo", { name: backEvent.name }) }}</a>
        <a class="button" :href="SITE" target="_blank" rel="noopener">{{ t("pub.openSite") }}</a>
      </div>
    </section>

    <template v-else>
      <p v-if="account.user" class="hint">{{ t("pub.accountNotYet") }}</p>

      <section v-if="token" class="card connected">
        <p class="state">✓ {{ t("pub.connected") }}</p>
        <p class="hint">{{ remembered ? t("pub.keptHere") : t("pub.keptTab") }}</p>
        <div class="row">
          <a v-if="backEvent" class="button primary" :href="`#/event/${backEvent.id}`">{{ t("pub.backTo", { name: backEvent.name }) }}</a>
          <a class="button" :href="SITE" target="_blank" rel="noopener">{{ t("pub.openSite") }}</a>
          <button class="link" @click="forget">{{ t("pub.forget") }}</button>
        </div>
      </section>

      <section v-else class="card">
        <h2>{{ t("pub.howTitle") }}</h2>
        <ol class="steps">
          <li>
            {{ t("pub.step1") }}
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">{{ t("pub.step1Link") }}</a>
          </li>
          <li>{{ t("pub.step2", { owner: OWNER, repo: REPO.split("/")[1] }) }}</li>
          <li>{{ t("pub.step3") }}</li>
          <li>{{ t("pub.step4") }}</li>
        </ol>
        <form class="row" @submit.prevent="useToken">
          <input type="password" dir="ltr" autocomplete="off" v-model="input" :placeholder="t('pub.tokenPh')" :aria-label="t('pub.tokenPh')" />
          <button class="primary" :disabled="busy || !input.trim()">{{ busy ? "…" : t("pub.useToken") }}</button>
        </form>
        <label class="check">
          <input type="checkbox" v-model="remember" />
          {{ t("pub.remember") }}
        </label>
        <p class="hint">{{ remember ? t("pub.rememberOn") : t("pub.rememberOff") }}</p>
        <p class="hint">{{ t("pub.tokenSafety") }}</p>
        <p class="hint">{{ t("pub.troubleshoot") }}</p>
      </section>
    </template>

    <p v-if="status" :class="['status', status.ok ? 'ok' : 'err']">{{ status.text }}</p>
  </main>
</template>

<style scoped>
.setup {
  max-width: 720px;
  margin: 0 auto;
  padding: 32px 20px 60px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
h1 {
  font-size: 26px;
  margin: 0;
}
h2 {
  font-size: 17px;
  margin: 0;
}
.lead {
  color: var(--muted);
  line-height: 1.6;
  margin: 0;
}
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 18px;
}
.connected .state {
  font-size: 18px;
  font-weight: 700;
  color: var(--ok);
  margin: 0;
}
.steps {
  margin: 0;
  padding-inline-start: 22px;
  line-height: 1.8;
  font-size: 15px;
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
  min-width: 240px;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
}
.hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}
.link {
  background: none;
  border: none;
  color: var(--muted);
  text-decoration: underline;
  font-size: 13px;
}
.status {
  margin: 0;
  padding: 10px 14px;
  border-radius: 8px;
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
