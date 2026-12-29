<script setup>
// "My NFC tags" on the events page: the tags known by name, to use again in
// any game (events/tagLibrary.js). Read a new one here (Chrome on Android),
// rename or forget one; the stations pick them from their own NFC parts.
import { computed, nextTick, ref } from "vue";
import { Trash2 } from "lucide-vue-next";
import { addMessages, t } from "../i18n.js";
import { events } from "./events.js";
import { forgetTag, knownTags, rememberTag, renameTag } from "./tagLibrary.js";
import { canNfc, readTag, tagKey, tagLabel } from "../play/nfc.js";

addMessages({
  he: {
    "mytags.title": "התגים שלי",
    "mytags.lead": "תגי NFC שכבר במקום (בתחתית מסלול, על שער, בבית) עם שם, כדי להשתמש בהם שוב בכל משחק בלי לקרוא אותם מחדש: בתחנה, תחת ״תגים שכבר נמצאים בעולם״, בוחרים מהרשימה.",
    "mytags.none": "עוד אין תגים. כל תג שקוראים בתחנה נשמר כאן.",
    "mytags.read": "📶 לקרוא תג חדש",
    "mytags.hold": "הצמידו את התג לגב הטלפון…",
    "mytags.name": "שם לתג",
    "mytags.uses": ({ n }) => (n ? (n === 1 ? "בתחנה אחת" : `ב־${n} תחנות`) : "עוד לא בשימוש"),
    "mytags.forget": "לשכוח את התג",
    "mytags.inUse": "התג בשימוש בתחנות: מסירים אותו משם קודם",
    "mytags.added": "התג נשמר ✓",
    "mytags.known": "התג הזה כבר ברשימה",
    "mytags.failed": "לא הצלחנו לקרוא. ודאו ש־NFC פועל ונסו שוב.",
    "mytags.unreadable": "את התג הזה אי אפשר לקרוא מדף אינטרנט. בחרו תג אחר.",
    "mytags.noSerial": "לתג הזה אין מספר סידורי שאפשר לקרוא.",
    "mytags.android": "קריאת תגים חדשים: בכרום באנדרואיד. תגים שבשימוש במשחקים שבחשבון מופיעים כאן בכל מכשיר.",
  },
  en: {
    "mytags.title": "My NFC tags",
    "mytags.lead": "NFC tags already in place (at the foot of a route, on a gate, at home), with names, to use again in any game without reading them again: in a station, under “Tags already out in the world”, pick from the list.",
    "mytags.none": "No tags yet. Every tag read in a station is kept here.",
    "mytags.read": "📶 Read a new tag",
    "mytags.hold": "Hold the tag to the back of the phone…",
    "mytags.name": "Name of the tag",
    "mytags.uses": ({ n }) => (n ? (n === 1 ? "In 1 station" : `In ${n} stations`) : "Not used yet"),
    "mytags.forget": "Forget the tag",
    "mytags.inUse": "The tag is used in stations: remove it there first",
    "mytags.added": "Tag kept ✓",
    "mytags.known": "That tag is already on the list",
    "mytags.failed": "Couldn't read it. Check that NFC is on and try again.",
    "mytags.unreadable": "This tag can't be read from a web page. Pick another one.",
    "mytags.noSerial": "That tag has no serial number to read.",
    "mytags.android": "Reading new tags: Chrome on Android. Tags used in the games in your account show up here on every device.",
  },
  es: {
    "mytags.title": "Mis etiquetas NFC",
    "mytags.lead": "Etiquetas NFC que ya están en su sitio (al pie de una vía, en una verja, en casa), con nombre, para usarlas de nuevo en cualquier juego sin volver a leerlas: en una estación, en «Etiquetas que ya están por el mundo», elígelas de la lista.",
    "mytags.none": "Aún no hay etiquetas. Cada etiqueta que lees en una estación se guarda aquí.",
    "mytags.read": "📶 Leer una etiqueta nueva",
    "mytags.hold": "Acerca la etiqueta a la parte de atrás del móvil…",
    "mytags.name": "Nombre de la etiqueta",
    "mytags.uses": ({ n }) => (n ? (n === 1 ? "En 1 estación" : `En ${n} estaciones`) : "Aún sin usar"),
    "mytags.forget": "Olvidar la etiqueta",
    "mytags.inUse": "La etiqueta se usa en estaciones: quítala de allí primero",
    "mytags.added": "Etiqueta guardada ✓",
    "mytags.known": "Esa etiqueta ya está en la lista",
    "mytags.failed": "No se ha podido leer. Comprueba que el NFC está activado y vuelve a intentarlo.",
    "mytags.unreadable": "Esta etiqueta no se puede leer desde una página web. Elige otra.",
    "mytags.noSerial": "Esa etiqueta no tiene un número de serie legible.",
    "mytags.android": "Leer etiquetas nuevas: Chrome en Android. Las etiquetas usadas en los juegos de tu cuenta aparecen aquí en cualquier dispositivo.",
  },
});

const nfcOn = canNfc();
const tags = computed(() => knownTags(events));
const busy = ref(false);
const said = ref("");
const list = ref(null);

async function read() {
  busy.value = true;
  said.value = "";
  try {
    const tag = await readTag();
    const key = tagKey(tag.serial);
    if (!key) said.value = "mytags.noSerial";
    else if (tags.value.some((x) => x.key === key)) said.value = "mytags.known";
    else {
      rememberTag({ key, label: tagLabel(tag), links: tag.links });
      said.value = "mytags.added";
      // The new tag's name, ready to type over.
      await nextTick();
      list.value?.querySelector("input")?.select();
    }
  } catch (e) {
    said.value = e?.message === "unreadable" ? "mytags.unreadable" : "mytags.failed";
  }
  busy.value = false;
}
</script>

<template>
  <section class="my-tags">
    <h2>📶 {{ t("mytags.title") }}</h2>
    <p class="hint">{{ t("mytags.lead") }}</p>
    <ul v-if="tags.length" ref="list" class="tag-list">
      <li v-for="tag in tags" :key="tag.key">
        <input
          :value="tag.label" dir="auto" :aria-label="t('mytags.name')" :placeholder="t('mytags.name')"
          @change="renameTag(tag.key, $event.target.value.trim(), events)"
        />
        <a v-if="tag.links[0]" :href="tag.links[0]" target="_blank" rel="noopener" class="link" dir="ltr">{{ tag.links[0].replace(/^https?:\/\//, "") }}</a>
        <span class="uses">{{ t("mytags.uses", { n: tag.uses }) }}</span>
        <button
          class="ghost small icon-only" :disabled="tag.uses > 0" :title="tag.uses ? t('mytags.inUse') : t('mytags.forget')"
          :aria-label="t('mytags.forget')" @click="forgetTag(tag.key)"
        ><Trash2 :size="15" /></button>
      </li>
    </ul>
    <p v-else class="none">{{ t("mytags.none") }}</p>
    <div class="row">
      <button v-if="nfcOn" class="ghost small" :disabled="busy" @click="read">{{ busy ? t("mytags.hold") : t("mytags.read") }}</button>
      <span v-if="said" class="said" role="status">{{ t(said) }}</span>
    </div>
    <p class="hint">{{ t("mytags.android") }}</p>
  </section>
</template>

<style scoped>
.my-tags {
  margin-top: 28px;
}
.my-tags h2 {
  font-size: 18px;
  margin: 0 0 4px;
}
.hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 4px 0;
}
.none {
  color: var(--muted);
}
.tag-list {
  list-style: none;
  margin: 12px 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.tag-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  padding: 8px 10px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
}
.tag-list input {
  flex: 1 1 200px;
  min-width: 0;
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font: inherit;
  background: var(--bg, #fff);
  color: inherit;
}
.link {
  font-size: 13px;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.uses {
  font-size: 13px;
  color: var(--muted);
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.said {
  font-weight: 600;
  font-size: 14px;
}
</style>
