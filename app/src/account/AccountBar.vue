<script setup>
// On the events page: sign in, and what is (and isn't yet) in the account.
import { computed, onMounted, ref, watch } from "vue";
import { Cloud, CloudOff, LogOut } from "lucide-vue-next";
import "./messages.js";
import "../privacy/messages.js";
import { lang, t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { accountsOn } from "./config.js";
import { account, googleButton, signOut } from "./account.js";
import { bringAllHere, bringHere, conflicts, localOnly, missingHere, saveAllHere, saveEvent, startSync, sync } from "./sync.js";

const button = ref(null);
const err = ref("");
async function showButton() {
  if (!button.value || account.user) return;
  try {
    await googleButton(button.value, {
      lang: lang.value,
      onDone: () => (err.value = ""),
      onError: (code) => (err.value = code),
    });
  } catch {
    err.value = "google";
  }
}
onMounted(() => {
  if (!accountsOn) return;
  startSync();
  showButton();
});
watch(() => account.user, (u) => !u && setTimeout(showButton));

const here = computed(() => localOnly());
const missing = computed(() => missingHere());
const clashes = computed(() => conflicts());
async function saveAll() {
  const n = await saveAllHere();
  if (n) toast(t("acc.saved", { n }));
}
async function bringAll() {
  const n = await bringAllHere();
  if (n) toast(t("acc.brought", { n }));
}
async function takeTheirs(ev) {
  try {
    await bringHere(ev.id);
  } catch (e) {
    err.value = e.code || "server";
  }
}
</script>

<template>
  <section v-if="accountsOn" class="account" :aria-label="t('acc.pitch')">
    <template v-if="!account.user">
      <p class="pitch"><Cloud :size="18" aria-hidden="true" /> {{ t("acc.pitch") }}</p>
      <div ref="button" class="google" />
      <p class="privacy-note">{{ t("privacy.signIn") }} <a href="privacy.html" target="_blank" rel="noopener">{{ t("privacy.link") }}</a></p>
    </template>
    <template v-else>
      <div class="who">
        <img v-if="account.user.picture" :src="account.user.picture" alt="" referrerpolicy="no-referrer" />
        <a href="#/account" class="me">{{ t("acc.signedIn", { name: account.user.name || account.user.email }) }}</a>
        <span class="state" aria-live="polite">
          <template v-if="sync.busy">{{ t("acc.saving") }}</template>
          <template v-else-if="sync.error"><CloudOff :size="15" aria-hidden="true" /> {{ t(`acc.err.${sync.error}`) }}</template>
          <template v-else-if="!here.length && !clashes.length"><Cloud :size="15" aria-hidden="true" /> {{ t("acc.allSaved") }}</template>
        </span>
        <button class="ghost small" @click="signOut"><LogOut :size="14" aria-hidden="true" /> {{ t("acc.signOut") }}</button>
      </div>
      <p v-if="sync.photosGone" class="line">📷 {{ t("acc.photosGone", { n: sync.photosGone }) }}</p>
      <p v-if="here.length" class="line">
        {{ t("acc.localOnly", { n: here.length }) }}
        <button class="small" @click="saveAll">{{ t("acc.saveHere") }}</button>
      </p>
      <p v-if="missing.length" class="line">
        {{ t("acc.missing", { n: missing.length }) }}
        <button class="small" @click="bringAll">{{ t("acc.bring") }}</button>
      </p>
      <p v-for="ev in clashes" :key="ev.id" class="line clash">
        {{ t("acc.conflict", { name: ev.name }) }}
        <button class="small" @click="saveEvent(ev, { force: true })">{{ t("acc.keepMine") }}</button>
        <button class="small" @click="takeTheirs(ev)">{{ t("acc.takeTheirs") }}</button>
      </p>
    </template>
    <p v-if="err" class="line bad">{{ t(`acc.err.${err}`) }}</p>
  </section>
</template>

<style scoped>
.account {
  margin: 14px 0 6px;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pitch,
.line {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-weight: 600;
}
.me {
  color: inherit;
}
.who img {
  width: 28px;
  height: 28px;
  border-radius: 50%;
}
.state {
  flex: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 400;
  color: var(--muted);
  font-size: 13px;
}
.clash {
  color: var(--warn);
}
.bad {
  color: var(--err);
}
.google {
  min-height: 44px;
}
.privacy-note {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--muted);
}
</style>
