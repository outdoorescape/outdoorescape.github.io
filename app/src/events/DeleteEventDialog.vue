<script setup>
// Deleting an event, or taking its game off the site, asks for a phrase to be
// retyped. A published event warns that its game is still on the site, and
// can take it down in the same step.
import { SHARE_FILE } from "../publish/shareImage.js";
import { computed, onMounted, ref } from "vue";
import "./deleteMessages.js";
import { lang, t } from "../i18n.js";
import { deleteEvent } from "./events.js";
import { deleteFromAccount } from "../account/sync.js";
import { deletePhrase, phraseMatches } from "./phrase.js";
import { gameUrls, PLAY } from "../publish/github.js";
import { publisher, unpublish } from "../publish/publisher.js";

const props = defineProps({
  event: { type: Object, required: true },
  // delete: the event (and its game, if asked); unpublish: only the game.
  mode: { type: String, default: "delete" },
});
const emit = defineEmits(["close", "done"]);

const FILES = ["game.json", "index.html", "organisers.html", SHARE_FILE];
const dialog = ref(null);
const phrase = deletePhrase(lang.value);
const typed = ref("");
const busy = ref(false);
const error = ref("");

const slug = props.event.publish?.slug || "";
const address = slug ? gameUrls(slug, PLAY).page : "";
const hasToken = !!publisher.value;
const takeDown = ref(props.mode === "unpublish" || (!!slug && hasToken));
const ok = computed(() => phraseMatches(typed.value, phrase) && !busy.value);

onMounted(() => dialog.value.showModal());

async function confirmIt() {
  if (!ok.value) return;
  busy.value = true;
  error.value = "";
  try {
    if (slug && takeDown.value) {
      await unpublish(publisher.value, slug, FILES);
      delete props.event.publish;
    }
    if (props.mode === "delete") {
      // From the account too, so it doesn't come back from there.
      try {
        await deleteFromAccount(props.event);
      } catch (e) {
        throw Object.assign(new Error("account"), { code: e.code === "changed" ? "accountChanged" : "account" });
      }
      deleteEvent(props.event.id);
    }
    dialog.value.close();
    emit("done");
  } catch (e) {
    error.value = t(`pub.err.${e.code || "failed"}`);
  } finally {
    busy.value = false;
  }
}
function cancel() {
  dialog.value.close();
}
</script>

<template>
  <dialog ref="dialog" class="danger" @close="emit('close')">
    <form method="dialog" @submit.prevent="confirmIt">
      <h3>{{ mode === "delete" ? t("del.title", { name: event.name }) : t("del.titleOff", { name: event.name }) }}</h3>
      <p>{{ mode === "delete" ? t("del.local") : t("del.off") }}</p>

      <div v-if="mode === 'delete' && slug" class="warn">
        <p>
          ⚠️ {{ t("del.published") }}
          <a :href="address" target="_blank" rel="noopener" dir="ltr">{{ address }}</a>
        </p>
        <label v-if="hasToken" class="check">
          <input type="checkbox" v-model="takeDown" />
          {{ t("del.alsoOff") }}
        </label>
        <p v-else>{{ t("del.noToken") }}</p>
        <p v-if="!takeDown" class="small">{{ t("del.staysUp") }}</p>
      </div>

      <label class="retype">
        <span>{{ t("del.retype") }} <code dir="auto">{{ phrase }}</code></span>
        <input type="text" dir="auto" autocomplete="off" spellcheck="false" v-model="typed" autofocus />
      </label>
      <p v-if="error" class="error">{{ error }}</p>

      <div class="buttons">
        <button type="button" @click="cancel">{{ t("del.cancel") }}</button>
        <button type="submit" class="really" :disabled="!ok">
          {{ busy ? "…" : mode === "delete" ? (slug && takeDown ? t("del.doBoth") : t("del.do")) : t("del.doOff") }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.danger {
  margin: auto;
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 22px;
  width: min(480px, 92vw);
  background: var(--panel);
  color: inherit;
}
.danger::backdrop {
  background: rgb(20 14 10 / 0.5);
}
form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
h3 {
  margin: 0;
  font-size: 18px;
}
p {
  margin: 0;
  line-height: 1.5;
  font-size: 14px;
}
.warn {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #fdf1e3;
  border: 1px solid #e8c79e;
  border-radius: 10px;
  padding: 10px 12px;
}
.warn a {
  color: var(--copper);
  word-break: break-all;
}
.small {
  font-size: 12px;
  color: var(--muted);
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
}
.retype {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 14px;
}
code {
  font-family: ui-monospace, Menlo, monospace;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 1px 6px;
  font-weight: 700;
  user-select: none;
}
.error {
  color: var(--err);
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.really {
  background: var(--err);
  color: #fff;
  border-color: var(--err);
}
.really:disabled {
  opacity: 0.45;
}
</style>
