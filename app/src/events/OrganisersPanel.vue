<script setup>
// Co-organisers of an event: the owner invites people by email and removes
// them; a co-organiser sees whose event it is and can leave it.
import { computed, ref, watch } from "vue";
import "../account/orgMessages.js";
import { t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { account } from "../account/account.js";
import { accountsOn } from "../account/config.js";
import { saveEvent, sync } from "../account/sync.js";
import { invite, listOrganisers, removeOrganiser } from "../account/organisers.js";
import { deleteEvent } from "./events.js";

const props = defineProps({ event: { type: Object, required: true } });

const inAccount = computed(() => !!account.user && props.event.server?.user === account.user.id && !!props.event.server.version);
const remote = computed(() => sync.remote.find((r) => r.id === props.event.id));
const isOwner = computed(() => (remote.value?.role || props.event.server?.role || "owner") === "owner");
const list = ref(null); // { owner, organisers }
const email = ref("");
const busy = ref(false);
const error = ref("");

function fail(e) {
  const key = `org.err.${e.code || "failed"}`;
  const text = t(key);
  error.value = text === key ? t("org.err.failed") : text;
}
async function load() {
  list.value = null;
  error.value = "";
  if (!inAccount.value) return;
  try {
    list.value = await listOrganisers(props.event.id);
  } catch (e) {
    fail(e);
  }
}
watch([() => props.event.id, inAccount], load, { immediate: true });

async function add() {
  const address = email.value.trim();
  if (!address) return;
  busy.value = true;
  error.value = "";
  try {
    list.value = await invite(props.event.id, address);
    email.value = "";
    toast(t("org.invitedToast", { email: address.toLowerCase() }));
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
async function remove(o) {
  busy.value = true;
  error.value = "";
  try {
    list.value = await removeOrganiser(props.event.id, o.email);
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
async function leave() {
  if (!confirm(t("org.leaveAsk"))) return;
  busy.value = true;
  try {
    await removeOrganiser(props.event.id, account.user.email);
    sync.remote = sync.remote.filter((r) => r.id !== props.event.id);
    deleteEvent(props.event.id);
    location.hash = "#/events";
  } catch (e) {
    fail(e);
    busy.value = false;
  }
}
async function saveIt() {
  busy.value = true;
  await saveEvent(props.event);
  busy.value = false;
}
const isMe = (o) => o.email === String(account.user?.email || "").toLowerCase();
</script>

<template>
  <div v-if="accountsOn" class="organisers">
    <h3>{{ t("org.heading") }}</h3>

    <p v-if="!account.user" class="hint">{{ t("org.signIn") }} <a href="#/account">{{ t("org.signInLink") }}</a></p>
    <template v-else-if="!inAccount">
      <p class="hint">{{ t("org.saveFirst") }}</p>
      <div><button :disabled="busy" @click="saveIt">{{ t("org.save") }}</button></div>
    </template>

    <template v-else>
      <p class="hint">{{ isOwner ? t("org.lead") : t("org.leadOrganiser", { name: list?.owner?.name || list?.owner?.email || "" }) }}</p>
      <ul v-if="list" class="people">
        <li v-if="list.owner">
          <img v-if="list.owner.picture" :src="list.owner.picture" alt="" referrerpolicy="no-referrer" />
          <span class="name" dir="auto">{{ list.owner.name || list.owner.email }}</span>
          <span v-if="isOwner" class="muted">{{ t("org.you") }}</span>
          <span class="chip owner">{{ t("org.owner") }}</span>
        </li>
        <li v-for="o in list.organisers" :key="o.email">
          <img v-if="o.picture" :src="o.picture" alt="" referrerpolicy="no-referrer" />
          <span class="name" dir="auto">{{ o.name || o.email }}</span>
          <span v-if="o.name" class="muted" dir="ltr">{{ o.email }}</span>
          <span v-if="isMe(o)" class="muted">{{ t("org.you") }}</span>
          <span :class="['chip', o.state]">{{ t(`org.${o.state}`) }}</span>
          <button v-if="isOwner" class="link" :disabled="busy" @click="remove(o)">{{ t("org.remove") }}</button>
        </li>
      </ul>
      <form v-if="isOwner" class="row" @submit.prevent="add">
        <input v-model="email" type="email" dir="ltr" :placeholder="t('org.email')" :aria-label="t('org.email')" autocomplete="off" />
        <button class="primary" :disabled="busy || !email.trim()">{{ t("org.invite") }}</button>
      </form>
      <p v-if="list?.organisers.length" class="hint small">{{ t("org.clashNote") }}</p>
      <div v-if="!isOwner"><button class="link" :disabled="busy" @click="leave">{{ t("org.leave") }}</button></div>
    </template>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.organisers {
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
.hint {
  margin: 0;
}
.people {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.people li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}
.people img {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}
.name {
  font-weight: 600;
}
.muted {
  color: var(--muted);
  font-size: 13px;
}
.chip {
  font-size: 12px;
  padding: 1px 9px;
  border-radius: 999px;
  border: 1px solid var(--border);
}
.chip.joined,
.chip.owner {
  background: #e3f1e8;
  border-color: #b9dcc5;
}
.chip.invited {
  background: #fdf0d5;
  border-color: #f0d9a8;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.row input {
  flex: 1 1 240px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  font: inherit;
}
.err {
  margin: 0;
  color: var(--err, #c62828);
}
.small {
  font-size: 13px;
}
</style>
