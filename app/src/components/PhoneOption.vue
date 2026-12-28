<script setup>
// In a challenge's settings: the opt-in for its version made for the phone
// (tools/phoneCards.js). The studio prefers paper; this is the exception.
import { addMessages, t } from "../i18n.js";

defineProps({
  settings: { type: Object, required: true }, // the tool's settings (s)
  note: { type: String, default: "" }, // shown when ticked: why the phone will still show the paper
});

addMessages({
  he: {
    "phoneOpt.label": "📱 במשחק בטלפון: גרסה שמותאמת למסך",
    "phoneOpt.hint": "בתחנה הזאת במשחק בטלפון מופיעים הטקסט, הטבלאות והשאלות מסודרים למסך, עם משבצות למילוי, במקום הדפים להדפסה מוקטנים. בלי הסימון, הטלפון מראה את הדפים כמו שהם מודפסים.",
  },
  en: {
    "phoneOpt.label": "📱 In the phone game: a version made for the screen",
    "phoneOpt.hint": "This station in the phone game shows its text, tables and questions laid out for the screen, with boxes to fill in, instead of the printed pages shrunk to fit. Without it, the phone shows the pages as they print.",
  },
  es: {
    "phoneOpt.label": "📱 En el juego en el móvil: una versión hecha para la pantalla",
    "phoneOpt.hint": "En el juego en el móvil, esta estación muestra su texto, tablas y preguntas colocados para la pantalla, con casillas para rellenar, en vez de las páginas impresas reducidas. Sin esto, el móvil muestra las páginas tal como se imprimen.",
  },
});
</script>

<template>
  <label><input type="checkbox" v-model="settings.phone" /> {{ t("phoneOpt.label") }}</label>
  <p v-if="settings.phone" class="hint">{{ t("phoneOpt.hint") }}</p>
  <p v-if="settings.phone && note" class="hint warn">⚠️ {{ note }}</p>
</template>
