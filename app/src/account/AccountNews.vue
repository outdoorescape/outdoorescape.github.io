<script setup>
// What's new for this account, on its page: invites to co-organise an
// event, and what admins decided about the games it sent for approval.
// Seeing them here marks the decisions as seen.
import { computed, onMounted, ref } from "vue";
import "./orgMessages.js";
import { lang, t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { account } from "./account.js";
import { answerInvite, listInvites, newsSeen } from "./organisers.js";
import { bringHere, refresh } from "./sync.js";
import { loadRequests, requests } from "../publish/requests.js";

const invites = ref([]);
const fresh = ref([]); // decisions not seen before this visit
const busy = ref(false);
const when = (ms) => new Date(ms).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] ?? "en-GB", { dateStyle: "medium", timeStyle: "short" });

onMounted(async () => {
  const unseen = account.user?.news?.decided || 0;
  try {
    invites.value = await listInvites();
  } catch {
    invites.value = [];
  }
  if (unseen) {
    await loadRequests();
    fresh.value = requests.list
      .filter((r) => r.state === "approved" || r.state === "rejected")
      .sort((a, b) => (b.decided || 0) - (a.decided || 0))
      .slice(0, unseen);
    newsSeen().catch(() => {});
  }
});

async function answer(inv, yes) {
  busy.value = true;
  try {
    await answerInvite(inv.event, yes);
    invites.value = invites.value.filter((i) => i !== inv);
    if (account.user?.news) account.user.news.invites = invites.value.length;
    if (yes) {
      await bringHere(inv.event);
      await refresh();
      toast(t("news.joined", { name: inv.name }));
    }
  } catch {
    toast(t("org.err.failed"));
  } finally {
    busy.value = false;
  }
}
const any = computed(() => invites.value.length || fresh.value.length);
</script>

<template>
  <section v-if="any" class="card news">
    <h2>{{ t("news.heading") }}</h2>
    <ul>
      <li v-for="inv in invites" :key="`i-${inv.event}`" class="invite">
        <span dir="auto">{{ t("news.invite", { from: inv.from.name || inv.from.email, name: inv.name }) }}</span>
        <span class="small">{{ when(inv.created) }}</span>
        <span class="row">
          <button class="primary small" :disabled="busy" @click="answer(inv, true)">{{ t("news.accept") }}</button>
          <button class="small" :disabled="busy" @click="answer(inv, false)">{{ t("news.decline") }}</button>
        </span>
      </li>
      <li v-for="r in fresh" :key="`r-${r.id}`" :class="r.state">
        <span dir="auto">{{ r.state === "approved" ? "✅" : "✋" }} {{ t(`news.${r.state}`, { title: r.title }) }}</span>
        <span v-if="r.note" class="note" dir="auto">“{{ r.note }}”</span>
        <span class="small">{{ when(r.decided) }}</span>
        <a v-if="r.event" :href="`#/event/${r.event}`" class="small">{{ t("news.open") }}</a>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.news {
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--warn, #b26a00) 6%, var(--bg-card, #fff));
}
h2 {
  margin: 0 0 8px;
  font-size: 1.1rem;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}
.row {
  display: flex;
  gap: 6px;
}
.small {
  font-size: 12px;
  color: var(--muted);
}
.note {
  font-style: italic;
}
</style>
