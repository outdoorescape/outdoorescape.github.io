<script setup>
// How full the browser's storage is, under the list of events: what takes
// the room, and ways to make some before saving starts to fail. Opens by
// itself once it's getting full.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { addMessages, t } from "../i18n.js";
import { toast } from "../composables/toast.js";
import { events } from "./events.js";
import { clearKind, sizeText as plainSize, storageUse } from "./storageUse.js";

// Kept left to right inside Hebrew text: "12 KB", not "KB 12".
const sizeText = (n) => `\u2066${plainSize(n)}\u2069`;

addMessages({
  he: {
    "sg.title": ({ pct }) => `הזיכרון של הדפדפן: ${pct}% בשימוש`,
    "sg.lead": "הסטודיו שומר הכול בדפדפן הזה, שיש לו מקום מוגבל. כשהוא מתמלא, שינויים חדשים לא נשמרים.",
    "sg.full": "הזיכרון כמעט מלא. כדאי לפנות מקום עכשיו, לפני ששינויים יפסיקו להישמר.",
    "sg.events": "האירועים שתופסים הכי הרבה מקום (תמונות תופסות הרבה):",
    "sg.tryouts": ({ size }) => `ניסיונות משחק שמורים: ${size}`,
    "sg.tryoutsHint": "נוצרים מחדש בכל לחיצה על \"לנסות את המשחק\".",
    "sg.played": ({ size }) => `משחקים ששוחקו במכשיר הזה: ${size}`,
    "sg.playedHint": "ההתקדמות של מי ששיחק כאן בקישור. אחרי המחיקה המשחק מתחיל מההתחלה במכשיר הזה.",
    "sg.tools": ({ size }) => `אתגרים שנפתחו מחוץ לאירוע: ${size}`,
    "sg.other": ({ size }) => `שאר הדברים: ${size}`,
    "sg.clear": "מחיקה",
    "sg.clearPlayed": "למחוק את ההתקדמות של המשחקים ששוחקו במכשיר הזה?",
    "sg.cleared": ({ size }) => `פונו ${size}`,
  },
  en: {
    "sg.title": ({ pct }) => `The browser's storage: ${pct}% used`,
    "sg.lead": "The studio keeps everything in this browser, which has limited room. Once it's full, new changes aren't saved.",
    "sg.full": "The storage is almost full. Make room now, before changes stop being saved.",
    "sg.events": "The events that take the most room (pictures take a lot):",
    "sg.tryouts": ({ size }) => `Saved game try-outs: ${size}`,
    "sg.tryoutsHint": "Made again each time you press \"Try the game\".",
    "sg.played": ({ size }) => `Games played on this device: ${size}`,
    "sg.playedHint": "The progress of whoever played here from a link. Once deleted, the game starts over on this device.",
    "sg.tools": ({ size }) => `Challenges opened outside an event: ${size}`,
    "sg.other": ({ size }) => `Everything else: ${size}`,
    "sg.clear": "Delete",
    "sg.clearPlayed": "Delete the progress of the games played on this device?",
    "sg.cleared": ({ size }) => `Freed ${size}`,
  },
  es: {
    "sg.title": ({ pct }) => `El almacenamiento del navegador: ${pct}% usado`,
    "sg.lead": "El estudio guarda todo en este navegador, que tiene un espacio limitado. Cuando se llena, los cambios nuevos no se guardan.",
    "sg.full": "El almacenamiento está casi lleno. Haz sitio ahora, antes de que los cambios dejen de guardarse.",
    "sg.events": "Los eventos que más sitio ocupan (las imágenes ocupan mucho):",
    "sg.tryouts": ({ size }) => `Pruebas del juego guardadas: ${size}`,
    "sg.tryoutsHint": "Se vuelven a crear cada vez que pulsas \"Probar el juego\".",
    "sg.played": ({ size }) => `Juegos jugados en este dispositivo: ${size}`,
    "sg.playedHint": "El progreso de quien haya jugado aquí desde un enlace. Al borrarlo, el juego empieza de nuevo en este dispositivo.",
    "sg.tools": ({ size }) => `Retos abiertos fuera de un evento: ${size}`,
    "sg.other": ({ size }) => `Todo lo demás: ${size}`,
    "sg.clear": "Borrar",
    "sg.clearPlayed": "¿Borrar el progreso de los juegos jugados en este dispositivo?",
    "sg.cleared": ({ size }) => `Liberados ${size}`,
  },
});

const FULL = 0.75;
const seen = ref(0);
const use = computed(() => (seen.value, storageUse(localStorage, events)));
const pct = computed(() => Math.round(use.value.share * 100));
const full = computed(() => use.value.share >= FULL);
const biggest = computed(() => use.value.events.slice(0, 5).filter((e) => e.size > 1024));

function clear(kind) {
  if (kind === "played" && !confirm(t("sg.clearPlayed"))) return;
  const before = use.value.used;
  clearKind(localStorage, kind);
  seen.value++;
  toast(t("sg.cleared", { size: sizeText(Math.max(0, before - use.value.used)) }));
}

// Read again when coming back to the page (a game played in another tab).
const again = () => seen.value++;
onMounted(() => window.addEventListener("focus", again));
onBeforeUnmount(() => window.removeEventListener("focus", again));
</script>

<template>
  <details class="gauge" :class="{ full }" :open="full">
    <summary>
      <span class="label">{{ t("sg.title", { pct }) }}</span>
      <span class="bar" role="meter" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100" :aria-label="t('sg.title', { pct })">
        <span class="fill" :style="{ width: `${Math.max(2, pct)}%` }" />
      </span>
    </summary>
    <p class="hint">{{ full ? t("sg.full") : t("sg.lead") }}</p>
    <template v-if="biggest.length">
      <p class="hint">{{ t("sg.events") }}</p>
      <ul class="events">
        <li v-for="e in biggest" :key="e.id">
          <a :href="`#/event/${e.id}`">{{ e.name }}</a>
          <span class="size">{{ sizeText(e.size) }}</span>
        </li>
      </ul>
    </template>
    <ul class="kinds">
      <li v-if="use.tryouts > 1024">
        <span>{{ t("sg.tryouts", { size: sizeText(use.tryouts) }) }} <small class="hint">{{ t("sg.tryoutsHint") }}</small></span>
        <button class="ghost small" @click="clear('tryouts')">{{ t("sg.clear") }}</button>
      </li>
      <li v-if="use.played > 1024">
        <span>{{ t("sg.played", { size: sizeText(use.played) }) }} <small class="hint">{{ t("sg.playedHint") }}</small></span>
        <button class="ghost small" @click="clear('played')">{{ t("sg.clear") }}</button>
      </li>
      <li v-if="use.tools > 1024"><span>{{ t("sg.tools", { size: sizeText(use.tools) }) }}</span></li>
      <li v-if="use.other > 1024"><span>{{ t("sg.other", { size: sizeText(use.other) }) }}</span></li>
    </ul>
  </details>
</template>

<style scoped>
.gauge {
  margin: 20px 0 8px;
  padding: 10px 14px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
}
.gauge.full {
  border-color: color-mix(in srgb, var(--warn) 45%, transparent);
  background: var(--warn-bg);
}
summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  cursor: pointer;
}
.label {
  font-weight: 600;
  font-size: 14px;
}
.full .label {
  color: var(--warn);
}
.bar {
  flex: 1 1 160px;
  height: 8px;
  border-radius: 4px;
  background: var(--tint);
  overflow: hidden;
}
.fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--copper);
}
.full .fill {
  background: var(--warn);
}
.hint {
  color: var(--muted);
  font-size: 13px;
  margin: 8px 0 4px;
}
ul {
  list-style: none;
  padding: 0;
  margin: 4px 0;
}
li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 5px 0;
  font-size: 14px;
  border-top: 1px solid var(--border);
}
li:first-child {
  border-top: 0;
}
.size {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
