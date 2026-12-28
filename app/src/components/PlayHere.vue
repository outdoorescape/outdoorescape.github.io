<script setup>
// "Play it here", beside a challenge's Print button: its version for the
// phone's screen, or else its printed pages as the phone game shows them, to
// play while building it, phone-sized or computer-sized (PlayPreview.vue).
import { defineAsyncComponent, inject, ref, unref } from "vue";
import { addMessages, t } from "../i18n.js";

defineProps({ settings: { type: Object, required: true } });

addMessages({
  he: {
    "play.button": "▶ לשחק כאן",
    "play.hint": "לנסות את האתגר על המסך, בגודל של טלפון או של מחשב, בעכבר או במגע.",
    "preview.title": "לשחק כאן",
    "preview.size": "גודל המסך",
    "preview.phone": "טלפון",
    "preview.computer": "מחשב",
    "preview.again": "להתחיל שוב",
    "preview.close": "לסגור",
    "preview.note": "כך האתגר נראה במשחק בטלפון, עם ההגדרות של עכשיו. מה שממלאים כאן לא נשמר.",
    "preview.building": "מכינים…",
    "preview.none": "עם ההגדרות האלה אין עדיין מה להראות: כדאי לבדוק את ההודעות בצד.",
    "preview.choose": "כדי שהגרסה הזאת תופיע במשחק, מסמנים באתגר את האפשרות ״📱 במשחק בטלפון״. בלי הסימון, הטלפון מראה את הדפים המודפסים.",
    "preview.pages": "לאתגר הזה אין גרסה למסך: כך הדפים המודפסים מופיעים במשחק בטלפון.",
  },
  en: {
    "play.button": "▶ Play it here",
    "play.hint": "Try the challenge on screen, phone-sized or computer-sized, with the mouse or by touch.",
    "preview.title": "Play it here",
    "preview.size": "Screen size",
    "preview.phone": "Phone",
    "preview.computer": "Computer",
    "preview.again": "Start again",
    "preview.close": "Close",
    "preview.note": "This is how the challenge looks in the phone game, with the settings as they are now. Nothing filled in here is kept.",
    "preview.building": "Getting it ready…",
    "preview.none": "With these settings there is nothing to show yet: check the messages beside it.",
    "preview.choose": "To use this version in the game, tick the challenge’s “📱 In the phone game” option. Without it, the phone shows the printed pages.",
    "preview.pages": "This challenge has no version for the screen: this is how its printed pages show in the phone game.",
  },
  es: {
    "play.button": "▶ Jugar aquí",
    "play.hint": "Prueba el reto en la pantalla, a tamaño de móvil o de ordenador, con el ratón o tocando.",
    "preview.title": "Jugar aquí",
    "preview.size": "Tamaño de pantalla",
    "preview.phone": "Móvil",
    "preview.computer": "Ordenador",
    "preview.again": "Empezar de nuevo",
    "preview.close": "Cerrar",
    "preview.note": "Así se ve el reto en el juego en el móvil, con los ajustes de ahora. Lo que rellenes aquí no se guarda.",
    "preview.building": "Preparándolo…",
    "preview.none": "Con estos ajustes todavía no hay nada que mostrar: mira los avisos de al lado.",
    "preview.choose": "Para usar esta versión en el juego, marca en el reto la opción «📱 En el juego en el móvil». Sin ella, el móvil muestra las páginas impresas.",
    "preview.pages": "Este reto no tiene versión para la pantalla: así se ven sus páginas impresas en el juego en el móvil.",
  },
});

// The challenge it belongs to (App.vue, events/StationView.vue); none in a thumbnail or a print.
const type = inject("toolType", null);
const playing = ref(false);
// Loaded only when asked: the phone game's views.
const PlayPreview = defineAsyncComponent(() => import("./PlayPreview.vue"));
</script>

<template>
  <button v-if="unref(type)" type="button" class="play-here" :title="t('play.hint')" @click="playing = true">{{ t("play.button") }}</button>
  <Teleport to="body">
    <PlayPreview v-if="playing" :type="unref(type)" :settings="settings" @close="playing = false" />
  </Teleport>
</template>
