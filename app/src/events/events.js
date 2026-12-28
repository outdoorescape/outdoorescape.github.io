// Events: a named set of stations, each a challenge with its own settings.
// Everything is kept in the browser. An event's list lives under one key;
// each station's settings (and picture) under keys of their own, which the
// challenge's tool reads through its settingsKey prop.
import { reactive, watch } from "vue";
import { CHALLENGES } from "../challenges.js";
import { parkTemplate } from "./parkTemplate.js";
import { BUILD } from "../build.js";

const KEY = "outdoorescape.events.v1";

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const events = reactive(load());

// When each event last changed (its own fields and station list; a station's
// tool settings are kept elsewhere and touch() marks those).
const lastSeen = new Map(events.map((e) => [e.id, snapshot(e)]));
// Publishing and playtest results, and where the account keeps it, are kept
// on the event too, but they don't change the game: they don't count as an edit.
function snapshot(e) {
  const { updated, publish, playtests, server, ...rest } = e;
  return JSON.stringify(rest);
}
watch(
  events,
  () => {
    for (const e of events) {
      const now = snapshot(e);
      if (lastSeen.has(e.id) && lastSeen.get(e.id) !== now) e.updated = Date.now();
      else if (!lastSeen.has(e.id) && !e.updated) e.updated = Date.now();
      lastSeen.set(e.id, now);
    }
    localStorage.setItem(KEY, JSON.stringify(events));
  },
  { deep: true },
);

/** Mark an event as just changed (e.g. a station's tool was edited). */
export function touch(event) {
  if (event) event.updated = Date.now();
}

/**
 * A published game against the site: "none" (not published), "changed" (the
 * game was edited after it was published), "studio" (the studio itself was
 * updated since: publishing again brings its newest pages) or "current".
 */
export function publishState(event, build = BUILD) {
  const at = event?.publish?.slug ? event.publish.at || 0 : null;
  if (at == null) return "none";
  // An earlier version was put back on the site.
  if (event.publish.restored) return "restored";
  // A second's grace: publishing itself writes to the event.
  if ((event.updated || 0) > at + 1000) return "changed";
  const built = Date.parse(build?.time);
  if (!Number.isNaN(built) && built > at) return "studio";
  return "current";
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** A reader of an event's station settings: settingsOf(event)(station). */
export const settingsOf = (event) => (st) => {
  try {
    return JSON.parse(localStorage.getItem(stationKey(event.id, st.id))) || {};
  } catch {
    return {};
  }
};

/** Where a station's settings are kept; its picture is under `${key}.image`. */
export const stationKey = (eventId, stationId) => `outdoorescape.event.${eventId}.${stationId}`;

export const findEvent = (id) => events.find((e) => e.id === id) || null;
/** A game's colour theme: its cards, its phone game and its web page all wear it. */
export const gameTheme = (ev) => ev?.page?.theme || "sandstone";
export const challengeOf = (station) => CHALLENGES.find((c) => c.id === station.type) || null;

export function createEvent(name) {
  const event = { id: newId(), name: name.trim(), stations: [], stationTags: true };
  events.push(event);
  return event;
}

function forgetStation(eventId, stationId) {
  const key = stationKey(eventId, stationId);
  localStorage.removeItem(key);
  localStorage.removeItem(`${key}.image`);
}

export function deleteEvent(id) {
  const i = events.findIndex((e) => e.id === id);
  if (i < 0) return;
  for (const st of events[i].stations) forgetStation(id, st.id);
  events.splice(i, 1);
}

/**
 * Add a station of a challenge. It starts from what that challenge's tool
 * holds right now (its own settings and picture), so work done in the tool
 * carries over; the station's copy is then edited on its own.
 */
export function addStation(event, type) {
  const challenge = CHALLENGES.find((c) => c.id === type);
  const station = { id: newId(), type, title: "", location: "", opens: "" };
  const key = stationKey(event.id, station.id);
  const copy = (from, to) => {
    const value = from && localStorage.getItem(from);
    if (!value) return;
    try {
      localStorage.setItem(to, value);
    } catch {
      // A picture too large to copy: the station starts without it.
    }
  };
  copy(challenge?.storageKey, key);
  copy(challenge?.imageKey, `${key}.image`);
  event.stations.push(station);
  return station;
}

export function removeStation(event, stationId) {
  const i = event.stations.findIndex((s) => s.id === stationId);
  if (i < 0) return;
  forgetStation(event.id, stationId);
  event.stations.splice(i, 1);
}

export function moveStation(event, index, by) {
  moveStationTo(event, index, index + by);
}

/** Move the station at `from` to position `to` (for dragging). */
export function moveStationTo(event, from, to) {
  if (from === to || to < 0 || to >= event.stations.length || from < 0 || from >= event.stations.length) return;
  const [st] = event.stations.splice(from, 1);
  event.stations.splice(to, 0, st);
}

// Copy a station's stored settings and picture to another key.
function copyStored(fromKey, toKey) {
  for (const suffix of ["", ".image"]) {
    const value = localStorage.getItem(fromKey + suffix);
    if (value == null) continue;
    try {
      localStorage.setItem(toKey + suffix, value);
    } catch {
      // No room for the picture: the copy goes without it.
    }
  }
}

/** A copy of a station, placed right after it. */
export function duplicateStation(event, index) {
  const from = event.stations[index];
  if (!from) return null;
  const copy = { ...JSON.parse(JSON.stringify(from)), id: newId() };
  copyStored(stationKey(event.id, from.id), stationKey(event.id, copy.id));
  event.stations.splice(index + 1, 0, copy);
  return copy;
}

/** A copy of a whole event, with its stations' settings and pictures. */
/** After stations get new ids: key locks and reused locks follow their stations to the new ids. */
function remapKeys(stations, ids) {
  for (const st of stations) {
    if (st.keyAt && ids.has(st.keyAt)) st.keyAt = ids.get(st.keyAt);
    if (st.lockFrom && ids.has(st.lockFrom)) st.lockFrom = ids.get(st.lockFrom);
  }
}

export function duplicateEvent(id, name) {
  const from = findEvent(id);
  if (!from) return null;
  const copy = { ...JSON.parse(JSON.stringify(from)), id: newId(), name, stations: [] };
  const ids = new Map();
  for (const st of from.stations) {
    const station = { ...JSON.parse(JSON.stringify(st)), id: newId() };
    ids.set(st.id, station.id);
    copyStored(stationKey(from.id, st.id), stationKey(copy.id, station.id));
    copy.stations.push(station);
  }
  remapKeys(copy.stations, ids);
  events.push(copy);
  return copy;
}

/**
 * Ready games to start from, each in Hebrew, English and Spanish: stations that lead
 * one to the next, with their settings, answers and codes filled in, and the
 * game's own words (the phone game's opening and ending, the game page).
 * Places are left for the organisers: every home and every trail is different.
 */
export const TEMPLATES = ["park", "example", "birthday", "desert", "city", "phonecity", "branches"];

function template(id, lang) {
  if (id === "park") return parkTemplate(lang);
  if (id === "birthday") return birthdayTemplate(lang);
  if (id === "desert") return desertTemplate(lang);
  if (id === "city") return cityTemplate(lang);
  if (id === "phonecity") return phoneCityTemplate(lang);
  if (id === "branches") return branchesTemplate(lang);
  const [he, es] = [lang === "he", lang === "es"];
  return {
    name: he ? "דוגמה: סוד השיטה" : es ? "Ejemplo: el secreto de la acacia" : "Example: the acacia's secret",
    stations: [
      {
        type: "letter-maze",
        settings: { message: he ? "חפשו מתחת לשיטה" : es ? "Buscad bajo la acacia" : "Look under the acacia" },
        fields: he
          ? { icon: "🌀", title: "המבוך", location: "נקודת ההתחלה", teaser: "מבוך שהדרך הנכונה בו מספרת לאן ללכת", answer: "מתחת לשיטה", opens: "מוביל לפאוץ' 1 מתחת לשיטה", hints: "רק האותיות שעל הדרך הנכונה נחשבות\nהתחילו מהחץ שבפינה" }
          : es
            ? { icon: "🌀", title: "El laberinto", location: "El punto de partida", teaser: "Un laberinto cuyo camino correcto dice adónde ir", answer: "bajo la acacia", opens: "Lleva a la bolsa 1, bajo la acacia", hints: "Solo cuentan las letras del camino correcto\nEmpezad por la flecha de la esquina" }
            : { icon: "🌀", title: "The maze", location: "The starting point", teaser: "A maze whose right path says where to go", answer: "under the acacia", opens: "Leads to pouch 1 under the acacia", hints: "Only the letters on the right path count\nStart at the arrow in the corner" },
      },
      {
        type: "word-search",
        // Its own words, in the game's language (not the studio's).
        settings: he
          ? { words: "גמל\nחול\nדיונה\nשיטה\nמכתש\nואדי\nנחש\nעקרב\nצל", message: "המילה היא מעיין" }
          : es
            ? { words: "CAMELLO\nARENA\nDUNA\nACACIA\nPIEDRA\nOASIS\nSERPIENTE\nCACTUS\nSOMBRA", message: "La palabra es fuente" }
            : { words: "CAMEL\nSAND\nDUNE\nACACIA\nCRATER\nWADI\nSNAKE\nSCORPION\nSHADE", message: "The word is spring" },
        fields: he
          ? { icon: "🔎", title: "התפזורת", location: "בתוך פאוץ' 1", teaser: "מילים מהמדבר, ומסר שנשאר", answer: "מעיין", opens: "המילה לתחנה הבאה", hints: "מחקו כל מילה שמצאתם\nקראו את האותיות שנשארו, שורה אחרי שורה" }
          : es
            ? { icon: "🔎", title: "La sopa de letras", location: "Dentro de la bolsa 1", teaser: "Palabras del desierto, y un mensaje que sobra", answer: "fuente", opens: "La palabra para la siguiente prueba", hints: "Tachad cada palabra que encontréis\nLeed las letras que quedan, fila a fila" }
            : { icon: "🔎", title: "The word search", location: "Inside pouch 1", teaser: "Desert words, and a message left over", answer: "spring", opens: "The word for the next station", hints: "Cross out every word you find\nRead the letters left, row by row" },
      },
      {
        type: "lock-code",
        settings: he ? { answer: "מעיין", method: "keypad", digits: "5" } : es ? { answer: "FUENTE", method: "keypad", digits: "6" } : { answer: "SPRING", method: "keypad", digits: "6" },
        fields: he
          ? { icon: "🔐", title: "המנעול", location: "ליד השיטה", teaser: "מקשי טלפון ישנים", answer: "מעיין", code: "49554", lockType: "digits", lockDigits: "5", opens: "פאוץ' 2: הסיום", hints: "כל אות כתובה על מקש אחד\nמ־ע־י־י־ן" }
          : es
            ? { icon: "🔐", title: "El candado", location: "Junto a la acacia", teaser: "Las teclas de un teléfono antiguo", answer: "FUENTE", code: "383683", lockType: "digits", lockDigits: "6", opens: "Bolsa 2: el final", hints: "Cada letra está en una tecla\nF-U-E-N-T-E" }
            : { icon: "🔐", title: "The lock", location: "By the acacia", teaser: "Old phone keys", answer: "SPRING", code: "777464", lockType: "digits", lockDigits: "6", opens: "Pouch 2: the finale", hints: "Each letter is on one key\nS-P-R-I-N-G" },
      },
    ],
  };
}

// Indoors, for children of about 7–11: only paper, scissors and one box with
// a number lock (or a box the grown-ups open when the code is right).
function birthdayTemplate(lang) {
  const [he, es] = [lang === "he", lang === "es"];
  return {
    name: he ? "מסיבת יום הולדת: המתנה הנעלמת" : es ? "Fiesta de cumpleaños: el regalo desaparecido" : "Birthday party: the vanishing present",
    theme: "flowers",
    play: he
      ? { intro: "מישהו החביא את המתנה של חתן או כלת השמחה! פתרו את החידות, מצאו את הרמזים שמוסתרים בבית ופתחו את התיבה.", finale: "מצאתם את המתנה! מזל טוב! 🎂" }
      : es
        ? { intro: "¡Alguien ha escondido el regalo de cumpleaños! Resolved los acertijos, encontrad las pistas escondidas por la casa y abrid la caja.", finale: "¡Habéis encontrado el regalo! ¡Feliz cumpleaños! 🎂" }
        : { intro: "Someone has hidden the birthday present! Solve the puzzles, find the clues hidden around the house and open the box.", finale: "You found the present! Happy birthday! 🎂" },
    page: he
      ? { where: "indoor", title: "המתנה הנעלמת", badge: "יום הולדת בבית", lead: "משחק בריחה ביתי למסיבת יום הולדת: חמש חידות שמובילות מחדר לחדר עד לתיבה עם המתנה.", facts: "גילאים: 7–11\nזמן: כ־45 דקות\nקבוצות של 3–5 ילדים", bring: "מספריים ודבק סלוטייפ\nעפרונות\nקופסה עם מנעול מספרים של 3 ספרות (או מבוגר ששומר על התיבה)", prep: "הדפיסו את כל הדפים וגזרו את חלקי הפאזל.\nהחביאו כל דף במקום שהחידה הקודמת מובילה אליו.\nכוונו את המנעול לקוד שבדף המארגנים.", cards: "🔣 | חידות מודפסות | כל חידה מגלה איפה בבית מחכה החידה הבאה.\n🏠 | מחדר לחדר | הרמזים מוחבאים בבית: מתחת לספה, במקרר, מאחורי השעון.\n🎁 | תיבה נעולה | הקוד מהחידה האחרונה פותח את התיבה עם המתנה.", timeline: "10 דקות: הסבר וחלוקה לקבוצות\n30 דקות: המשחק\n5 דקות: פתיחת המתנה", safety: "לא מחביאים רמזים בתנור, בכיריים או בארון התרופות." }
      : es
        ? { where: "indoor", title: "El regalo desaparecido", badge: "Cumpleaños en casa", lead: "Un juego de escape casero para una fiesta de cumpleaños: cinco acertijos que llevan de habitación en habitación hasta la caja con el regalo.", facts: "Edades: 7–11\nDuración: unos 45 minutos\nEquipos de 3 a 5 niños", bring: "Tijeras y celo\nLápices\nUna caja con un candado de 3 cifras (o un adulto que vigile la caja)", prep: "Imprimid todas las páginas y recortad las piezas del puzle.\nEsconded cada página donde lleva el acertijo anterior.\nPoned en el candado el código de la página de organizadores.", cards: "🔣 | Acertijos impresos | Cada acertijo dice en qué parte de la casa espera el siguiente.\n🏠 | De habitación en habitación | Las pistas se esconden por la casa: debajo de la mesa, en la nevera, detrás del reloj.\n🎁 | Una caja cerrada | El código del último acertijo abre la caja con el regalo.", timeline: "10 minutos: explicación y equipos\n30 minutos: el juego\n5 minutos: abrir el regalo", safety: "No escondáis pistas en el horno, en la vitro ni en el botiquín." }
        : { where: "indoor", title: "The vanishing present", badge: "Birthday at home", lead: "A home escape game for a birthday party: five puzzles that lead from room to room to the box with the present.", facts: "Ages: 7–11\nTime: about 45 minutes\nTeams of 3–5 children", bring: "Scissors and sticky tape\nPencils\nA box with a 3-digit number lock (or a grown-up who guards the box)", prep: "Print every page and cut out the jigsaw pieces.\nHide each page where the puzzle before it leads.\nSet the lock to the code on the organisers' page.", cards: "🔣 | Printed puzzles | Each puzzle tells where in the house the next one waits.\n🏠 | Room to room | The clues hide around the house: under the sofa, in the fridge, behind the clock.\n🎁 | A locked box | The code from the last puzzle opens the box with the present.", timeline: "10 minutes: explain and make teams\n30 minutes: the game\n5 minutes: open the present", safety: "No clues in the oven, on the hob or in the medicine cupboard." },
    stations: [
      {
        type: "symbols",
        settings: { message: he ? "חפשו מתחת לספה" : es ? "Buscad debajo de la mesa" : "Look under the sofa", set: "pigpen" },
        fields: he
          ? { icon: "🔣", title: "המכתב הסודי", location: "ביד של חתן או כלת השמחה", teaser: "מכתב בסימנים מוזרים, ודף מפתח", answer: "מתחת לספה", opens: "התפזורת מחכה מתחת לספה", hints: "כל סימן הוא אות אחת\nמצאו את הסימן בדף המפתח" }
          : es
            ? { icon: "🔣", title: "La carta secreta", location: "En manos del niño o la niña del cumpleaños", teaser: "Una carta con signos extraños, y una página clave", answer: "debajo de la mesa", opens: "La sopa de letras espera debajo de la mesa", hints: "Cada signo es una letra\nBuscad el signo en la página clave" }
            : { icon: "🔣", title: "The secret letter", location: "Handed to the birthday child", teaser: "A letter in strange signs, and a key page", answer: "under the sofa", opens: "The word search waits under the sofa", hints: "Each sign is one letter\nFind the sign on the key page" },
      },
      {
        type: "word-search",
        settings: he
          ? { words: "עוגה\nבלון\nמתנה\nנרות\nכובע\nממתק\nשיר\nריקוד\nחגיגה", message: "בתוך המקרר", level: "easy" }
          : es
            ? { words: "TARTA\nGLOBO\nREGALO\nVELAS\nGORRO\nCARAMELO\nPAYASO\nBAILE\nFIESTA", message: "Dentro de la nevera", level: "easy" }
            : { words: "CAKE\nBALLOON\nGIFT\nCANDLES\nHAT\nCANDY\nSONG\nDANCE\nPARTY", message: "Inside the fridge", level: "easy" },
        fields: he
          ? { icon: "🔎", title: "תפזורת המסיבה", location: "מתחת לספה", teaser: "מילים של מסיבה, ומסר שנשאר", answer: "בתוך המקרר", opens: "חלקי הפאזל מחכים במקרר", hints: "סמנו כל מילה שמצאתם\nקראו את האותיות שנשארו" }
          : es
            ? { icon: "🔎", title: "Sopa de letras de la fiesta", location: "Debajo de la mesa", teaser: "Palabras de fiesta, y un mensaje que sobra", answer: "dentro de la nevera", opens: "Las piezas del puzle esperan en la nevera", hints: "Tachad cada palabra que encontréis\nLeed las letras que quedan" }
            : { icon: "🔎", title: "Party word search", location: "Under the sofa", teaser: "Party words, and a message left over", answer: "inside the fridge", opens: "The jigsaw pieces wait in the fridge", hints: "Cross out every word you find\nRead the letters that are left" },
      },
      {
        type: "jigsaw",
        settings: { message: he ? "מאחורי השעון" : es ? "Detrás del reloj" : "Behind the clock", rows: 3, cols: 3 },
        fields: he
          ? { icon: "🧩", title: "הפאזל", location: "בתוך המקרר", teaser: "פאזל של תשעה חלקים", answer: "מאחורי השעון", opens: "המבוך מחכה מאחורי השעון", hints: "התחילו מהפינות" }
          : es
            ? { icon: "🧩", title: "El puzle", location: "Dentro de la nevera", teaser: "Un puzle de nueve piezas", answer: "detrás del reloj", opens: "El laberinto espera detrás del reloj", hints: "Empezad por las esquinas" }
            : { icon: "🧩", title: "The jigsaw", location: "Inside the fridge", teaser: "A nine-piece jigsaw", answer: "behind the clock", opens: "The maze waits behind the clock", hints: "Start with the corners" },
      },
      {
        type: "letter-maze",
        settings: { message: he ? "בארון הנעליים" : es ? "En el zapatero" : "In the shoe cupboard", level: "easy" },
        fields: he
          ? { icon: "🌀", title: "המבוך", location: "מאחורי השעון", teaser: "מבוך שהדרך הנכונה בו מספרת לאן ללכת", answer: "בארון הנעליים", opens: "חידת הגפרורים מחכה בארון הנעליים", hints: "רק האותיות שעל הדרך הנכונה נחשבות" }
          : es
            ? { icon: "🌀", title: "El laberinto", location: "Detrás del reloj", teaser: "Un laberinto cuyo camino correcto dice adónde ir", answer: "en el zapatero", opens: "El acertijo de las cerillas espera en el zapatero", hints: "Solo cuentan las letras del camino correcto" }
            : { icon: "🌀", title: "The maze", location: "Behind the clock", teaser: "A maze whose right path says where to go", answer: "in the shoe cupboard", opens: "The matchstick puzzle waits in the shoe cupboard", hints: "Only the letters on the right path count" },
      },
      {
        type: "matchstick",
        settings: { code: "385", kind: "add", ops: "plus" },
        fields: he
          ? { icon: "🔥", title: "תרגילי הגפרורים", location: "בארון הנעליים", teaser: "תרגילים שגויים: מוסיפים גפרור אחד ומתקנים", answer: "385", code: "385", lockType: "digits", lockDigits: "3", opens: "התיבה עם המתנה!", hints: "בכל תרגיל מוסיפים גפרור אחד בלבד\nהתוצאה של כל תרגיל היא ספרה אחת בקוד" }
          : es
            ? { icon: "🔥", title: "Cuentas con cerillas", location: "En el zapatero", teaser: "Cuentas equivocadas: añadid una cerilla para arreglar cada una", answer: "385", code: "385", lockType: "digits", lockDigits: "3", opens: "¡La caja con el regalo!", hints: "Añadid una sola cerilla a cada cuenta\nEl resultado de cada cuenta es una cifra del código" }
            : { icon: "🔥", title: "Matchstick sums", location: "In the shoe cupboard", teaser: "Wrong sums: add one match to fix each", answer: "385", code: "385", lockType: "digits", lockDigits: "3", opens: "The box with the present!", hints: "Add only one match to each sum\nEach sum's result is one digit of the code" },
      },
    ],
  };
}

// Outdoors, on a desert trail: the phone game knows where each place is and
// which way the players face. The organisers set the places on the trail.
function desertTemplate(lang) {
  const [he, es] = [lang === "he", lang === "es"];
  return {
    name: he ? "שביל במדבר: המפה האבודה" : es ? "Ruta por el desierto: el mapa perdido" : "Desert trail: the lost map",
    theme: "desert",
    play: he
      ? { intro: "לפני שנים איבד נווד במדבר את המפה שלו. הוא השאיר אחריו סימנים לאורך השביל: מצאו אותם, ופתחו את התיבה שבסוף הדרך.", finale: "מצאתם את המפה האבודה! זכרו לשתות מים בדרך חזרה." }
      : es
        ? { intro: "Hace años, un nómada del desierto perdió su mapa. Dejó señales a lo largo del sendero: encontradlas y abrid la caja que hay al final del camino.", finale: "¡Habéis encontrado el mapa perdido! Acordaos de beber agua a la vuelta." }
        : { intro: "Years ago a desert wanderer lost his map. He left signs along the trail: find them, and open the box at the end of the way.", finale: "You found the lost map! Remember to drink water on the way back." },
    page: he
      ? { where: "outdoor", title: "המפה האבודה", badge: "משחק בשטח", lead: "משחק בריחה בשביל מדברי: ארבע תחנות: הטלפון בודק שהגעתם לעץ הנכון, ואחר כך שאתם מכוונים אותו לכיוונים הנכונים.", facts: "גילאים: 9 ומעלה, עם מבוגר\nזמן: כשעתיים\nאורך: עד 3 ק\"מ", bring: "3 ליטר מים לאדם\nכובע ונעליים סגורות\nטלפון טעון (פתחו את המשחק פעם אחת כשיש קליטה)\nעיפרון", prep: "סמנו בעורך של תחנה 1 את המקום של העץ הבודד (הטלפון בודק שהגעתם אליו).\nהניחו את הדפים בשקיות אטומות במקומות.\nכוונו את המנעול לקוד שבדף המארגנים.", cards: "📡 | פענוח בשטח | חידות מודפסות שמחכות לאורך השביל.\n📍 | הטלפון יודע איפה אתם | כשמגיעים למקום שהחידה מתארת, התחנה הבאה נפתחת.\n🧭 | מצפן | מכוונים את הטלפון לכיוונים שהחידה נותנת.\n🔐 | תיבה בסוף השביל | המילה האחרונה הופכת לקוד של המנעול.", timeline: "בבוקר, לפני החום.\n15 דקות: הסבר בנקודת ההתחלה\nשעה וחצי: המשחק\n15 דקות: סיום בצל", safety: "לא יוצאים לשביל בשעות החמות.\nנשארים על השביל המסומן.\nמבוגר יודע איפה כל קבוצה." }
      : es
        ? { where: "outdoor", title: "El mapa perdido", badge: "Juego al aire libre", lead: "Un juego de escape en un sendero del desierto, con cuatro pruebas: el móvil comprueba que habéis llegado al árbol correcto y, después, que lo apuntáis en las direcciones correctas.", facts: "Edades: a partir de 9 años, con un adulto\nDuración: unas dos horas\nDistancia: hasta 3 km", bring: "3 litros de agua por persona\nGorra y calzado cerrado\nUn móvil cargado (abrid el juego una vez mientras haya cobertura)\nUn lápiz", prep: "Marcad el árbol solitario como lugar de la prueba 1 en el editor de pruebas (el móvil comprueba que habéis llegado).\nDejad las páginas en bolsas cerradas en cada lugar.\nPoned en el candado el código de la página de organizadores.", cards: "📡 | Descifrar en el sendero | Acertijos impresos os esperan por el camino.\n📍 | El móvil sabe dónde estáis | Llegad al lugar que describe un acertijo y se abrirá la siguiente prueba.\n🧭 | Brújula | Apuntad el móvil en las direcciones que da un acertijo.\n🔐 | Una caja al final | La última palabra se convierte en el código del candado.", timeline: "Por la mañana, antes de que apriete el calor.\n15 minutos: explicación en la salida\nHora y media: el juego\n15 minutos: final a la sombra", safety: "No salgáis en las horas de más calor.\nNo os salgáis del sendero señalizado.\nUn adulto sabe dónde está cada equipo." }
        : { where: "outdoor", title: "The lost map", badge: "Outdoor game", lead: "An escape game on a desert trail: four stations: the phone checks you reached the right tree, then that you point it the right ways.", facts: "Ages: 9 and up, with a grown-up\nTime: about two hours\nLength: up to 3 km", bring: "3 litres of water each\nA hat and closed shoes\nA charged phone (open the game once while there is signal)\nA pencil", prep: "Mark the lone tree as station 1's place in the station editor (the phone checks you reached it).\nLeave the pages in sealed bags at the places.\nSet the lock to the code on the organisers' page.", cards: "📡 | Decoding on the trail | Printed puzzles wait along the way.\n📍 | The phone knows where you are | Reach the place a puzzle describes, and the next station opens.\n🧭 | Compass | Point the phone at the directions a puzzle gives.\n🔐 | A box at the end | The last word turns into the lock's code.", timeline: "In the morning, before the heat.\n15 minutes: briefing at the start\nAn hour and a half: the game\n15 minutes: finish in the shade", safety: "Don't go out in the hot hours.\nStay on the marked trail.\nA grown-up knows where every team is." },
    stations: [
      {
        type: "codes",
        settings: { message: he ? "לכו אל העץ הבודד" : es ? "Id al árbol solitario" : "Go to the lone tree", code: "morse" },
        fields: he
          ? { icon: "📡", title: "האיתות", location: "נקודת ההתחלה", teaser: "פענחו את הנקודות והקווים: הם אומרים לאן ללכת. כשתגיעו לשם, הטלפון יפתח את התחנה הבאה", answer: "העץ הבודד | לכו אל העץ הבודד", code: "שיטה48", lockType: "gps", opens: "ליד העץ: דרכו של הפרש", hints: "נקודה היא צליל קצר וקו הוא צליל ארוך\nדף המפתח מראה כל אות", gmNotes: "סמנו כאן את המקום של העץ הבודד. אם המיקום לא עובד, תנו לשחקנים את קוד הגיבוי שיטה48." }
          : es
            ? { icon: "📡", title: "La señal", location: "El punto de partida", teaser: "Descifrad los puntos y las rayas: dicen adónde ir. Cuando lleguéis, el móvil abrirá la siguiente prueba", answer: "el árbol solitario | id al árbol solitario", code: "ACACIA48", lockType: "gps", opens: "Junto al árbol: el camino del caballo", hints: "Un punto es un pitido corto y una raya, uno largo\nLa página clave muestra cada letra", gmNotes: "Marca el árbol solitario como lugar de esta prueba. Si la ubicación falla, da a los jugadores el código de reserva ACACIA48." }
            : { icon: "📡", title: "The signal", location: "The starting point", teaser: "Decode the dots and dashes: they say where to go. When you get there, the phone opens the next station", answer: "the lone tree | go to the lone tree", code: "ACACIA48", lockType: "gps", opens: "At the tree: the knight's path", hints: "A dot is a short beep and a dash a long one\nThe key page shows every letter", gmNotes: "Mark the lone tree as this station's place. If the location fails, give the players the backup code ACACIA48." },
      },
      {
        type: "knight",
        settings: { message: he ? "צפון מזרח דרום" : es ? "Norte este sur" : "North east south", how: "picture" },
        fields: he
          ? { icon: "♞", title: "העץ הבודד", location: "ליד העץ הבודד", teaser: "דרכו של הפרש נותנת שלושה כיוונים. כוונו את הטלפון אליהם, אחד אחרי השני", answer: "צפון מזרח דרום", code: "N E S", lockType: "compass", opens: "המכתב מחכה מתחת לסלע הגדול, ליד העץ", hints: "הפרש זז כמו האות ר\nהתחילו בכוכב" }
          : es
            ? { icon: "♞", title: "El árbol solitario", location: "Junto al árbol solitario", teaser: "El camino del caballo da tres direcciones. Apuntad el móvil hacia ellas, una tras otra", answer: "norte este sur", code: "N E S", lockType: "compass", opens: "La carta espera bajo la roca grande, cerca del árbol", hints: "El caballo se mueve en forma de L\nEmpezad en la estrella" }
            : { icon: "♞", title: "The lone tree", location: "By the lone tree", teaser: "The knight's path gives three directions. Point the phone at them, one after another", answer: "north east south", code: "N E S", lockType: "compass", opens: "The letter waits under the big rock near the tree", hints: "The knight moves in an L\nStart at the star" },
      },
      {
        type: "acrostic",
        settings: he
          ? { message: "תמר", heading: "המכתב של הנווד", text: "תמיד שתו מים לפני שממשיכים בדרך.\nמי שמחפש בצל הסלעים ימצא מנוחה.\nרק מי שמסתכל היטב רואה את מה שמוסתר." }
          : es
            ? { message: "PALMA", heading: "La carta del nómada", text: "Parad a la sombra antes de seguir caminando.\nAquí el desierto guarda un secreto.\nLo que el viento deja atrás merece una mirada.\nMuchos han pasado por aquí sin darse cuenta.\nAbrid bien los ojos." }
            : { message: "PALM", heading: "The wanderer's letter", text: "Pause in the shade before you walk on.\nAll of the desert keeps a secret somewhere.\nLook closely at what the wind has left behind.\nMany have passed here without noticing." },
        fields: he
          ? { icon: "✉️", title: "הסלע הגדול", location: "מתחת לסלע הגדול", teaser: "מכתב שמסתירה מילה אחת", answer: "תמר", opens: "המילה לתיבה שבסוף השביל", hints: "קראו רק את האות הראשונה בכל שורה" }
          : es
            ? { icon: "✉️", title: "La roca grande", location: "Bajo la roca grande", teaser: "Una carta que esconde una palabra", answer: "PALMA", opens: "La palabra para la caja del final del sendero", hints: "Leed solo la primera letra de cada línea" }
            : { icon: "✉️", title: "The big rock", location: "Under the big rock", teaser: "A letter that hides one word", answer: "PALM", opens: "The word for the box at the end of the trail", hints: "Read only the first letter of each line" },
      },
      {
        type: "lock-code",
        settings: he ? { answer: "תמר", method: "keypad", digits: "3" } : es ? { answer: "PALMA", method: "keypad", digits: "5" } : { answer: "PALM", method: "keypad", digits: "4" },
        fields: he
          ? { icon: "🔐", title: "התיבה", location: "סוף השביל", teaser: "מקשי טלפון ישנים", answer: "תמר", code: "747", lockType: "digits", lockDigits: "3", opens: "המפה האבודה והפתעה", hints: "כל אות כתובה על מקש אחד" }
          : es
            ? { icon: "🔐", title: "La caja", location: "El final del sendero", teaser: "Las teclas de un teléfono antiguo", answer: "PALMA", code: "72562", lockType: "digits", lockDigits: "5", opens: "El mapa perdido y una sorpresa", hints: "Cada letra está en una tecla" }
            : { icon: "🔐", title: "The box", location: "The end of the trail", teaser: "Old phone keys", answer: "PALM", code: "7256", lockType: "digits", lockDigits: "4", opens: "The lost map and a surprise", hints: "Each letter is on one key" },
      },
    ],
  };
}

// A walk in town: a square with a bench, a lookout, a gate. The phone finds
// the bench with hot and cold, and checks which ways the players face; the
// organisers mark the bench on their own street and set the box's lock.
function cityTemplate(lang) {
  const [he, es] = [lang === "he", lang === "es"];
  return {
    name: he ? "סיור בעיר: סוד הרחוב" : es ? "Paseo por la ciudad: el secreto de la calle" : "City walk: the street's secret",
    theme: "coast",
    play: he
      ? { intro: "מישהו השאיר סימנים ברחובות השכונה. פענחו אותם, לכו בעקבותיהם, ומצאו את מה שמוסתר מאחורי השער.", finale: "גיליתם את סוד הרחוב! 🏙️" }
      : es
        ? { intro: "Alguien ha dejado señales por las calles del barrio. Descifradlas, seguidlas y encontrad lo que se esconde tras la puerta.", finale: "¡Habéis descubierto el secreto de la calle! 🏙️" }
        : { intro: "Someone left signs in the streets around here. Decode them, follow them, and find what's hidden behind the gate.", finale: "You found the street's secret! 🏙️" },
    page: he
      ? { where: "outdoor", title: "סוד הרחוב", badge: "סיור בעיר", lead: "משחק בריחה ברחובות השכונה: ארבע תחנות, עם \"חם וקר\" בטלפון שמוביל לספסל הנכון ומצפן שבודק לאן מסתכלים.", facts: "גילאים: 8 ומעלה, עם מבוגר\nזמן: כשעה וחצי\nאורך: עד 2 ק\"מ, על מדרכות", bring: "טלפון טעון (פתחו את המשחק פעם אחת כשיש קליטה)\nעיפרון\nבקבוק מים", prep: "סמנו בעורך של תחנה 1 את המקום של הספסל בכיכר.\nהחביאו את דף התחנה השלישית ליד הספסל, ואת התיבה הנעולה ליד שער.\nכוונו את המנעול לקוד שבדף המארגנים.", cards: "🔣 | צופן סמלים | הדף הראשון אומר לאן ללכת.\n🔥 | חם וקר | הטלפון אומר אם מתחממים או מתקררים בדרך לספסל.\n🧭 | מצפן | מכוונים את הטלפון לכיוונים שהמבוך נותן.\n🔐 | תיבה ליד השער | המילה האחרונה הופכת לקוד של המנעול.", timeline: "15 דקות: הסבר בנקודת ההתחלה\nשעה: המשחק\n15 דקות: סיום ליד השער", safety: "חוצים רק במעבר חצייה.\nהולכים בקבוצה, ומבוגר יודע איפה כל קבוצה.\nלא נכנסים לחצרות פרטיות." }
      : es
        ? { where: "outdoor", title: "El secreto de la calle", badge: "Paseo por la ciudad", lead: "Un juego de escape por las calles de vuestro barrio: cuatro pruebas, con un «frío o caliente» en el móvil que lleva al banco correcto y una brújula que comprueba hacia dónde miráis.", facts: "Edades: a partir de 8 años, con un adulto\nDuración: hora y media, más o menos\nDistancia: hasta 2 km, por aceras", bring: "Un móvil cargado (abrid el juego una vez mientras haya cobertura)\nUn lápiz\nUna botella de agua", prep: "Marcad el banco de la plaza como lugar de la prueba 1 en el editor de pruebas.\nEsconded la página de la prueba 3 cerca del banco, y la caja cerrada cerca de una puerta.\nPoned en el candado el código de la página de organizadores.", cards: "🔣 | Cifrado de símbolos | La primera página dice adónde ir.\n🔥 | Frío o caliente | El móvil os dice si os acercáis o os alejáis del banco.\n🧭 | Brújula | Apuntad el móvil en las direcciones que da el laberinto.\n🔐 | Una caja junto a la puerta | La última palabra se convierte en el código del candado.", timeline: "15 minutos: explicación en la salida\nUna hora: el juego\n15 minutos: final junto a la puerta", safety: "Cruzad solo por los pasos de peatones.\nId en grupo, y que un adulto sepa dónde está cada equipo.\nNo entréis en jardines privados." }
        : { where: "outdoor", title: "The street's secret", badge: "City walk", lead: "An escape game in the streets around you: four stations, with \"hot and cold\" on the phone leading to the right bench and a compass that checks where you look.", facts: "Ages: 8 and up, with a grown-up\nTime: about an hour and a half\nLength: up to 2 km, on pavements", bring: "A charged phone (open the game once while there is signal)\nA pencil\nA bottle of water", prep: "Mark the bench in the square as station 1's place in the station editor.\nHide station 3's page near the bench, and the locked box near a gate.\nSet the lock to the code on the organisers' page.", cards: "🔣 | Symbol cipher | The first page says where to go.\n🔥 | Hot and cold | The phone says warmer or colder on the way to the bench.\n🧭 | Compass | Point the phone the ways the maze gives.\n🔐 | A box by the gate | The last word turns into the lock's code.", timeline: "15 minutes: briefing at the start\nAn hour: the game\n15 minutes: finish by the gate", safety: "Cross only at crossings.\nWalk as a group, and a grown-up knows where every team is.\nDon't go into private gardens." },
    stations: [
      {
        type: "symbols",
        settings: { message: he ? "לכו אל הספסל בכיכר" : es ? "Id al banco de la plaza" : "Go to the bench in the square", set: "pigpen" },
        fields: he
          ? { icon: "📍", title: "הסימנים", location: "נקודת ההתחלה", teaser: "צופן סמלים שאומר לאן ללכת", answer: "הספסל בכיכר | לכו אל הספסל בכיכר", code: "ספסל17", lockType: "gps", radius: 25, hotCold: true, opens: "ליד הספסל: מבוך הכיוונים", hints: "כל סמל הוא אות: חפשו אותו במפתח\nהמילה הראשונה היא פועל" }
          : es
            ? { icon: "📍", title: "Las señales", location: "El punto de partida", teaser: "Un cifrado de símbolos que dice adónde ir", answer: "el banco de la plaza | id al banco de la plaza", code: "BANCO17", lockType: "gps", radius: 25, hotCold: true, opens: "Junto al banco: el laberinto de direcciones", hints: "Cada símbolo es una letra: buscadlo en la clave\nLa primera palabra es un verbo" }
            : { icon: "📍", title: "The signs", location: "The starting point", teaser: "A symbol cipher that says where to go", answer: "the bench in the square | go to the bench in the square", code: "BENCH17", lockType: "gps", radius: 25, hotCold: true, opens: "By the bench: the maze of ways", hints: "Each symbol is a letter: find it in the key\nThe first word is a verb" },
      },
      {
        type: "letter-maze",
        settings: { message: he ? "מערב צפון" : es ? "Oeste norte" : "West north", level: "easy" },
        fields: he
          ? { icon: "🧭", title: "הספסל", location: "הספסל בכיכר", teaser: "מבוך שהדרך בו נותנת שני כיוונים", answer: "מערב צפון", code: "W N", lockType: "compass", lockDigits: "2", opens: "דף השער מחכה מתחת לספסל", hints: "רק האותיות שעל הדרך נחשבות\nכוונו את הטלפון לכל כיוון בתורו" }
          : es
            ? { icon: "🧭", title: "El banco", location: "El banco de la plaza", teaser: "Un laberinto cuyo camino da dos direcciones", answer: "oeste norte", code: "W N", lockType: "compass", lockDigits: "2", opens: "La página de la puerta espera debajo del banco", hints: "Solo cuentan las letras del camino\nApuntad el móvil hacia cada dirección, por turnos" }
            : { icon: "🧭", title: "The bench", location: "The bench in the square", teaser: "A maze whose path gives two directions", answer: "west north", code: "W N", lockType: "compass", lockDigits: "2", opens: "The gate page waits under the bench", hints: "Only the letters on the path count\nPoint the phone at each direction in turn" },
      },
      {
        type: "word-search",
        settings: he
          ? { words: "רחוב\nכיכר\nספסל\nפנס\nמדרכה\nשלט\nגינה\nבית\nחלון", message: "המילה היא שער", level: "easy" }
          : es
            ? { words: "CALLE\nPLAZA\nBANCO\nFAROLA\nACERA\nPARQUE\nCASA\nVENTANA\nESQUINA", message: "La palabra es puerta", level: "easy" }
            : { words: "STREET\nSQUARE\nBENCH\nLAMP\nSIGN\nGARDEN\nHOUSE\nWINDOW\nCORNER", message: "The word is gate", level: "easy" },
        fields: he
          ? { icon: "🔎", title: "תפזורת הרחוב", location: "מתחת לספסל", teaser: "מילים מהרחוב, ומילה שנשארת", answer: "שער", opens: "המילה לתיבה ליד השער", hints: "סמנו כל מילה שמצאתם\nקראו את האותיות שנשארו" }
          : es
            ? { icon: "🔎", title: "Sopa de letras de la calle", location: "Debajo del banco", teaser: "Palabras de la calle, y una palabra que sobra", answer: "puerta", opens: "La palabra para la caja junto a la puerta", hints: "Tachad cada palabra que encontréis\nLeed las letras que quedan" }
            : { icon: "🔎", title: "Street word search", location: "Under the bench", teaser: "Street words, and one word left over", answer: "gate", opens: "The word for the box by the gate", hints: "Cross out every word you find\nRead the letters that are left" },
      },
      {
        type: "lock-code",
        settings: he ? { answer: "שער", method: "keypad", digits: "3" } : es ? { answer: "PUERTA", method: "keypad", digits: "6" } : { answer: "GATE", method: "keypad", digits: "4" },
        fields: he
          ? { icon: "🔐", title: "השער", location: "ליד השער", teaser: "מקשי טלפון ישנים", answer: "שער", code: "797", lockType: "digits", lockDigits: "3", opens: "סוד הרחוב", hints: "כל אות כתובה על מקש אחד" }
          : es
            ? { icon: "🔐", title: "La puerta", location: "Junto a la puerta", teaser: "Las teclas de un teléfono antiguo", answer: "PUERTA", code: "783782", lockType: "digits", lockDigits: "6", opens: "El secreto de la calle", hints: "Cada letra está en una tecla" }
            : { icon: "🔐", title: "The gate", location: "By the gate", teaser: "Old phone keys", answer: "GATE", code: "4283", lockType: "digits", lockDigits: "4", opens: "The street's secret", hints: "Each letter is on one key" },
      },
    ],
  };
}

// A city walk played with the phone: each station opens only when the players
// reach its place. Two puzzles are on the phone; two are posters hung in the
// street that only the phone can read, through its camera: a letter grid
// under the phone's mask, and a message under the phone's red filter. No
// locks and no boxes. The organisers mark the four places on their streets.
const ARRIVE = { arrive: true, arriveAt: "", arriveRadius: 40, arriveShow: false };
function phoneCityTemplate(lang) {
  const [he, es] = [lang === "he", lang === "es"];
  const mark = he
    ? "סמנו בעורך התחנה את המקום (או הדביקו קואורדינטות). בלי מקום, התחנה נפתחת מיד כשהקודמת נפתרת."
    : es
      ? "Marca el lugar en el editor de la prueba (o pega unas coordenadas). Si no tiene lugar, la prueba se abre en cuanto se resuelve la anterior."
      : "Mark the place in the station editor (or paste coordinates). Without one, the station opens as soon as the one before it is solved.";
  const poster = he
    ? " תלו את הכרזה (A4, בשקית ניילון שקופה) בגובה העיניים, במקום מוצל ולא מבריק."
    : es
      ? " Cuelga el cartel (A4, en una funda de plástico transparente) a la altura de los ojos, a la sombra y lejos de reflejos."
      : " Hang the poster (A4, in a clear plastic sleeve) at eye level, in shade and away from glare.";
  return {
    name: he ? "סיור בעיר עם הטלפון: האותיות האבודות" : es ? "Paseo por la ciudad con el móvil: las letras perdidas" : "City walk with the phone: the lost letters",
    theme: "coast",
    play: he
      ? { intro: "מישהו פיזר חידות ברחובות, וכל אחת מחכה במקום משלה. הטלפון יודע איפה: הגיעו למקום, והחידה נפתחת. חלק מהחידות תלויות על הקיר, ורק מצלמת הטלפון יודעת לקרוא אותן.", finale: "פתרתם את כל החידות של העיר! 🏙️ הראו את המסך הזה בקיוסק, ומחכה לכם הפתעה." }
      : es
        ? { intro: "Alguien ha repartido acertijos por las calles, cada uno en su propio sitio. El móvil sabe dónde: llegad allí y el acertijo se abrirá. Algunos acertijos están colgados en las paredes, y solo la cámara del móvil puede leerlos.", finale: "¡Habéis resuelto todos los acertijos de la ciudad! 🏙️ Enseñad esta pantalla en el quiosco y os espera una sorpresa." }
        : { intro: "Someone scattered puzzles through the streets, each waiting at a place of its own. The phone knows where: get there, and the puzzle opens. Some puzzles hang on walls, and only the phone's camera can read them.", finale: "You solved every puzzle in the city! 🏙️ Show this screen at the kiosk for a surprise." },
    page: he
      ? { where: "outdoor", title: "האותיות האבודות", badge: "סיור בעיר · עם הטלפון", lead: "משחק בריחה ברחובות, עם הטלפון ביד: כל חידה נפתחת כשמגיעים למקום שלה. שתי חידות נמצאות בטלפון, ושתיים תלויות ברחוב כרזות, ונקראות רק דרך המצלמה: עם מסכה שמגלה אותיות, ועם מסנן אדום שמעלים רעש.", facts: "גילאים: 8 ומעלה, עם מבוגר\nזמן: כשעה\nאורך: כ־2 ק\"מ, על מדרכות", bring: "טלפון טעון עם מיקום ומצלמה\nפתחו את המשחק פעם אחת כשיש קליטה\nבקבוק מים", prep: "סמנו את ארבעת המקומות בעורך התחנות: נקודת המפגש, מזרקה, סניף דואר וגינה ציבורית (או מקומות אחרים: שנו גם את החידות).\nהדפיסו את שתי הכרזות (תחנות 2 ו־4, הכרזה האדומה במדפסת צבעונית) ותלו אותן במקומות, בשקיות ניילון שקופות.\nבדקו את הכרזות דרך הטלפון במקום עצמו, באור של אותה שעה.\nנסו את המשחק בעצמכם עם \"לנסות את המשחק\", ושלחו לשחקנים את הקישור או את הברקוד.", cards: "📍 | נפתח במקום | כל חידה נפתחת רק כשמגיעים למקום שלה.\n📷 | כרזות שרק הטלפון קורא | מסכה עם חלונות מעל רשת של אותיות, ומסנן אדום שמעלים רעש.\n🗺️ | מוביל הלאה | כל תשובה אומרת לאן ממשיכים.", timeline: "10 דקות: הסבר בנקודת המפגש\n45 דקות: המשחק\n5 דקות: הפתעה בקיוסק", safety: "חוצים רק במעבר חציה ובאור ירוק.\nמבוגר נשאר עם הקבוצה.\nמסתכלים על הרחוב, לא רק על הטלפון.", notes: "בסוף היום מורידים את הכרזות." }
      : es
        ? { where: "outdoor", title: "Las letras perdidas", badge: "Paseo por la ciudad · con el móvil", lead: "Un juego de escape por las calles, móvil en mano: cada acertijo se abre cuando llegáis a su sitio. Dos acertijos están en el móvil, y otros dos cuelgan en la calle como carteles que solo se pueden leer con la cámara: con una máscara que descubre letras y con un filtro rojo que borra el ruido.", facts: "Edades: a partir de 8 años, con un adulto\nDuración: una hora, más o menos\nDistancia: unos 2 km, por aceras", bring: "Un móvil cargado, con ubicación y cámara\nAbrid el juego una vez mientras haya cobertura\nUna botella de agua", prep: "Marcad los cuatro lugares en el editor de pruebas: el punto de encuentro, una fuente, una oficina de Correos y un parque (u otros lugares: entonces cambiad también los acertijos).\nImprimid los dos carteles (pruebas 2 y 4, el rojo en una impresora a color) y colgadlos en su sitio, en fundas de plástico transparentes.\nComprobad los carteles con el móvil en el mismo sitio, con la luz de esa hora del día.\nProbad el juego vosotros primero con «Probar el juego» y después enviad a los jugadores el enlace o el código QR.", cards: "📍 | Se abre en el sitio | Cada acertijo se abre solo cuando llegáis a su sitio.\n📷 | Carteles que solo lee el móvil | Una máscara con ventanas sobre una cuadrícula de letras, y un filtro rojo que borra el ruido.\n🗺️ | Siempre adelante | Cada respuesta dice adónde ir después.", timeline: "10 minutos: explicación en el punto de encuentro\n45 minutos: el juego\n5 minutos: una sorpresa en el quiosco", safety: "Cruzad solo por los pasos de peatones, con el semáforo en verde.\nUn adulto se queda con el equipo.\nMirad la calle, no solo el móvil.", notes: "Al final del día, quitad los carteles." }
        : { where: "outdoor", title: "The lost letters", badge: "City walk · with the phone", lead: "An escape game in the streets, phone in hand: each puzzle opens when you reach its place. Two puzzles are on the phone, and two hang in the street as posters that can only be read through the camera: with a mask that reveals letters, and with a red filter that wipes out noise.", facts: "Ages: 8 and up, with a grown-up\nTime: about an hour\nLength: about 2 km, on pavements", bring: "A charged phone with location and camera\nOpen the game once while there is signal\nA bottle of water", prep: "Mark the four places in the station editor: the meeting point, a fountain, a post office and a public garden (or other places: then change the puzzles too).\nPrint the two posters (stations 2 and 4, the red one on a colour printer) and hang them at their places, in clear plastic sleeves.\nCheck the posters through the phone on the spot, in that time of day's light.\nPlay it yourself first with \"Try the game\", then send the players the link or the QR code.", cards: "📍 | Opens on the spot | Each puzzle opens only when you reach its place.\n📷 | Posters only the phone can read | A mask with windows over a letter grid, and a red filter that wipes out noise.\n🗺️ | Leads on | Each answer says where to go next.", timeline: "10 minutes: briefing at the meeting point\n45 minutes: the game\n5 minutes: a surprise at the kiosk", safety: "Cross only at crossings, on green.\nA grown-up stays with the team.\nWatch the street, not only the phone.", notes: "Take the posters down at the end of the day." },
    stations: [
      {
        type: "symbols",
        settings: { message: he ? "לכו אל המזרקה" : es ? "Id a la fuente" : "Go to the fountain", set: "pigpen" },
        fields: he
          ? { icon: "🔣", title: "הסימנים", location: "נקודת המפגש", teaser: "צופן סמלים בטלפון שאומר לאן ללכת", answer: "המזרקה | לכו אל המזרקה", opens: "ליד המזרקה תלויה כרזה", hints: "כל סמל הוא אות: חפשו אותו במפתח\nהמילה השנייה היא מקום עם מים", gmNotes: mark, ...ARRIVE }
          : es
            ? { icon: "🔣", title: "Las señales", location: "El punto de encuentro", teaser: "Un cifrado de símbolos en el móvil que dice adónde ir", answer: "la fuente | id a la fuente", opens: "Junto a la fuente cuelga un cartel", hints: "Cada símbolo es una letra: buscadlo en la clave\nLa última palabra es un lugar con agua", gmNotes: mark, ...ARRIVE }
            : { icon: "🔣", title: "The signs", location: "The meeting point", teaser: "A symbol cipher on the phone that says where to go", answer: "the fountain | go to the fountain", opens: "A poster hangs by the fountain", hints: "Each symbol is a letter: find it in the key\nThe last word is a place with water", gmNotes: mark, ...ARRIVE },
      },
      {
        type: "camera-grille",
        settings: { message: he ? "ליד הדואר" : es ? "Correos" : "Post office", paper: "A4" },
        fields: he
          ? { icon: "📷", title: "הכרזה במזרקה", location: "המזרקה", teaser: "כרזה של אותיות. הסתכלו עליה דרך הטלפון, ויישרו את הפינות", answer: "הדואר | ליד הדואר", opens: "החידה הבאה מחכה ליד סניף הדואר", hints: "לחצו על הכפתור של המצלמה וכוונו אל הכרזה\nהתקרבו או התרחקו עד שהריבועים השחורים בתוך המסגרות הצהובות\nקראו את החלונות שורה אחרי שורה, מימין לשמאל", gmNotes: mark + poster, ...ARRIVE }
          : es
            ? { icon: "📷", title: "El cartel de la fuente", location: "La fuente", teaser: "Un cartel de letras. Miradlo con el móvil y alinead las esquinas", answer: "correos | la oficina de correos", opens: "El siguiente acertijo espera junto a la oficina de Correos", hints: "Pulsad el botón de la cámara y apuntad al cartel\nAcercaos o alejaos hasta que los cuadrados negros encajen en los marcos amarillos\nLeed las ventanas fila a fila, de izquierda a derecha", gmNotes: mark + poster, ...ARRIVE }
            : { icon: "📷", title: "The fountain poster", location: "The fountain", teaser: "A poster of letters. Look at it through the phone and line up the corners", answer: "post office | the post office", opens: "The next puzzle waits by the post office", hints: "Tap the camera button and point it at the poster\nMove closer or further until the black squares sit in the yellow frames\nRead the windows row by row, left to right", gmNotes: mark + poster, ...ARRIVE },
      },
      {
        type: "clocks",
        settings: { code: "385", read: "hour", lock: 3, level: "easy", numbers: true },
        fields: he
          ? { icon: "🕓", title: "סניף הדואר", location: "סניף הדואר", teaser: "שלושה שעונים בטלפון, וכל אחד מראה ספרה", answer: "385", opens: "החידה האחרונה תלויה בגינה הציבורית", hints: "השעה שכל שעון מראה היא ספרה\nקראו את השעונים לפי הסדר", gmNotes: mark, ...ARRIVE }
          : es
            ? { icon: "🕓", title: "La oficina de Correos", location: "La oficina de Correos", teaser: "Tres relojes en el móvil, y cada uno muestra una cifra", answer: "385", opens: "El último acertijo cuelga en el parque", hints: "La hora de cada reloj es una cifra\nLeed los relojes en orden", gmNotes: mark, ...ARRIVE }
            : { icon: "🕓", title: "The post office", location: "The post office", teaser: "Three clocks on the phone, each showing a digit", answer: "385", opens: "The last puzzle hangs in the public garden", hints: "The hour each clock shows is a digit\nRead the clocks in order", gmNotes: mark, ...ARRIVE },
      },
      {
        type: "red-filter",
        settings: { message: he ? "ההפתעה בקיוסק" : es ? "La sorpresa está en el quiosco" : "The surprise is at the kiosk", phone: true, shade: "medium", paper: "A4", testStrip: false },
        fields: he
          ? { icon: "🔴", title: "הכרזה בגינה", location: "הגינה הציבורית", teaser: "כרזה מלאה בשרבוטים אדומים. רק מסנן אדום מגלה מה מסתתר בה", answer: "קיוסק | ההפתעה בקיוסק | בקיוסק", opens: "סוף הדרך: הקיוסק", hints: "לחצו על הכפתור של המסנן האדום וכוונו אל הכרזה\nאם עדיין יש רעש, הזיזו את פס החדות", gmNotes: mark + poster, ...ARRIVE }
          : es
            ? { icon: "🔴", title: "El cartel del parque", location: "El parque", teaser: "Un cartel lleno de garabatos rojos. Solo un filtro rojo muestra lo que esconde", answer: "quiosco | la sorpresa está en el quiosco | en el quiosco", opens: "El final del camino: el quiosco", hints: "Pulsad el botón del filtro rojo y apuntad al cartel\nSi aún queda ruido, moved la barra de contraste", gmNotes: mark + poster, ...ARRIVE }
            : { icon: "🔴", title: "The garden poster", location: "The public garden", teaser: "A poster full of red scribbles. Only a red filter shows what hides in it", answer: "kiosk | the surprise is at the kiosk | at the kiosk", opens: "The end of the way: the kiosk", hints: "Tap the red filter button and point it at the poster\nIf noise is still there, move the contrast slider", gmNotes: mark + poster, ...ARRIVE },
      },
    ],
  };
}

// A day in the park with side branches: warm-up stations for the waits, at
// the meeting point while everyone arrives (1א 1ב) and at the picnic table
// while the food cooks (3א). They open with their main station, end with
// "well done", and the route carries on without them.
function branchesTemplate(lang) {
  const [he, es] = [lang === "he", lang === "es"];
  const warm = he
    ? "תחנת חימום: נפתחת יחד עם התחנה הראשית שמעליה, לזמן ההמתנה שם, ולא פותחת דבר. מי שמדלג עליה לא נתקע."
    : es
      ? "Una prueba de calentamiento: se abre con la prueba principal de encima, para la espera allí, y no abre nada. Saltársela no bloquea a nadie."
      : "A warm-up station: it opens with the main station above it, for the wait there, and opens nothing. Skipping it blocks no one.";
  return {
    name: he ? "יום כיף בפארק: עם תחנות חימום" : es ? "Un día en el parque: con pruebas de calentamiento" : "A day in the park: with warm-up stations",
    theme: "north",
    play: he
      ? { intro: "יום כיף בפארק! בדרך אל ההפתעה מחכות חידות. חלק מהן הן תחנות חימום, לזמן שבו מחכים: פותרים בשביל הכיף, ומקבלים כל הכבוד.", finale: "פתחתם את הסל! 🧺 ההפתעה שלכם." }
      : es
        ? { intro: "¡Un día de diversión en el parque! De camino a la sorpresa os esperan acertijos. Algunos son de calentamiento, para los ratos de espera: resolvedlos por diversión y llevaos un «¡muy bien!».", finale: "¡Habéis abierto la cesta! 🧺 La sorpresa es vuestra." }
        : { intro: "A fun day in the park! Puzzles wait on the way to the surprise. Some are warm-ups, for the times you wait: solve them for fun, and get a well done.", finale: "You opened the basket! 🧺 The surprise is yours." },
    page: he
      ? { where: "outdoor", title: "יום כיף בפארק", badge: "משפחות · עם תחנות חימום", lead: "משחק בריחה ליום בפארק: ארבע תחנות במסלול, ותחנות חימום למקומות שבהם מחכים: בזמן שכולם מגיעים, ובזמן שהאוכל על האש.", facts: "גילאים: 6 ומעלה, עם מבוגר\nזמן: כשעה וחצי, עם הפסקת אוכל\nקבוצות של 3–6", bring: "טלפון טעון (פתחו את המשחק פעם אחת כשיש קליטה)\nעפרונות ומספריים\nסל או קופסה עם מנעול מספרים של 3 ספרות", prep: "הדפיסו את הדפים וגזרו את חלקי הפאזל.\nתחנות החימום (1א, 1ב, 3א) נשארות עם המנחה בנקודת המפגש ובשולחן הפיקניק, ומחולקות כשמחכים.\nהחביאו את דפי המסלול במקומות שהחידות מתארות.\nכוונו את המנעול לקוד שבדף המארגנים.", cards: "🗺️ | מסלול | ארבע תחנות שכל אחת מובילה לבאה.\n⏳ | תחנות חימום | חידות לזמן ההמתנה, שלא עוצרות את המסלול.\n🧺 | סל נעול | הקוד מהתחנה האחרונה פותח את ההפתעה.", timeline: "15 דקות: מתאספים, ובינתיים חידות חימום\n30 דקות: המסלול עד שולחן הפיקניק\n30 דקות: אוכל, ובינתיים חידת חימום\n15 דקות: סוף המסלול וההפתעה", safety: "מבוגר נשאר עם כל קבוצה.\nלא מתקרבים לאש בלי מבוגר.\nשותים מים." }
      : es
        ? { where: "outdoor", title: "Un día en el parque", badge: "Familias · con calentamientos", lead: "Un juego de escape para un día en el parque: cuatro pruebas en la ruta, y pruebas de calentamiento para los sitios donde toca esperar: mientras llega todo el mundo y mientras se hace la comida.", facts: "Edades: a partir de 6 años, con un adulto\nDuración: hora y media, con una pausa para comer\nEquipos de 3 a 6", bring: "Un móvil cargado (abrid el juego una vez mientras haya cobertura)\nLápices y tijeras\nUna cesta o caja con un candado de 3 cifras", prep: "Imprimid las páginas y recortad las piezas del puzle.\nLos calentamientos (1a, 1b, 3a) se quedan con quien dirige el juego en el punto de encuentro y en la mesa de pícnic, y se reparten durante la espera.\nEsconded las páginas de la ruta en los lugares que describen los acertijos.\nPoned en el candado el código de la página de organizadores.", cards: "🗺️ | Una ruta | Cuatro pruebas, y cada una lleva a la siguiente.\n⏳ | Calentamientos | Acertijos para las esperas, que nunca paran la ruta.\n🧺 | Una cesta cerrada | El código de la última prueba abre la sorpresa.", timeline: "15 minutos: llegada, con acertijos de calentamiento mientras tanto\n30 minutos: la ruta hasta la mesa de pícnic\n30 minutos: comida, con un calentamiento mientras tanto\n15 minutos: el final de la ruta y la sorpresa", safety: "Un adulto se queda con cada equipo.\nNadie se acerca al fuego sin un adulto.\nBebed agua." }
        : { where: "outdoor", title: "A day in the park", badge: "Families · with warm-ups", lead: "An escape game for a day in the park: four stations on the route, and warm-up stations for the places where you wait: while everyone arrives, and while the food cooks.", facts: "Ages: 6 and up, with a grown-up\nTime: about an hour and a half, with a food break\nTeams of 3–6", bring: "A charged phone (open the game once while there is signal)\nPencils and scissors\nA basket or box with a 3-digit number lock", prep: "Print the pages and cut out the jigsaw pieces.\nThe warm-ups (1a, 1b, 3a) stay with the host at the meeting point and the picnic table, handed out while people wait.\nHide the route's pages at the places the puzzles describe.\nSet the lock to the code on the organisers' page.", cards: "🗺️ | A route | Four stations, each leading to the next.\n⏳ | Warm-ups | Puzzles for the waits, which never hold up the route.\n🧺 | A locked basket | The code from the last station opens the surprise.", timeline: "15 minutes: gathering, with warm-up puzzles meanwhile\n30 minutes: the route to the picnic table\n30 minutes: food, with a warm-up meanwhile\n15 minutes: the end of the route and the surprise", safety: "A grown-up stays with every team.\nNo one goes near the fire without a grown-up.\nDrink water." },
    stations: [
      {
        type: "symbols",
        settings: { message: he ? "ליד הספסל הכחול" : es ? "Junto al banco azul" : "By the blue bench", set: "pigpen" },
        fields: he
          ? { icon: "🔣", title: "המכתב בסימנים", location: "נקודת המפגש", teaser: "מכתב בסימנים מוזרים, ודף מפתח", answer: "ליד הספסל הכחול | הספסל הכחול", opens: "המבוך מחכה ליד הספסל הכחול", hints: "כל סימן הוא אות אחת\nמצאו את הסימן בדף המפתח" }
          : es
            ? { icon: "🔣", title: "La carta en signos", location: "El punto de encuentro", teaser: "Una carta con signos extraños, y una página clave", answer: "junto al banco azul | el banco azul", opens: "El laberinto espera junto al banco azul", hints: "Cada signo es una letra\nBuscad el signo en la página clave" }
            : { icon: "🔣", title: "The letter in signs", location: "The meeting point", teaser: "A letter in strange signs, and a key page", answer: "by the blue bench | the blue bench", opens: "The maze waits by the blue bench", hints: "Each sign is one letter\nFind the sign on the key page" },
      },
      {
        type: "word-search",
        settings: he
          ? { words: "עץ\nפרח\nציפור\nאבן\nענן\nשמש\nנמלה\nעלה\nדבורה", message: "טיול נעים", level: "easy" }
          : es
            ? { words: "ROBLE\nFLOR\nNUBE\nPIEDRA\nSOL\nHORMIGA\nHOJA\nABEJA\nRAMA", message: "Disfrutad del paseo", level: "easy" }
            : { words: "TREE\nFLOWER\nBIRD\nSTONE\nCLOUD\nSUN\nANT\nLEAF\nBEE", message: "Enjoy the walk", level: "easy" },
        fields: he
          ? { icon: "🔎", title: "תפזורת הטבע", location: "נקודת המפגש, בזמן שמחכים לכולם", teaser: "מילים מהפארק, ומסר שנשאר", answer: "טיול נעים", warmup: true, gmNotes: warm, hints: "סמנו כל מילה שמצאתם\nקראו את האותיות שנשארו" }
          : es
            ? { icon: "🔎", title: "Sopa de letras de la naturaleza", location: "El punto de encuentro, mientras esperáis a todos", teaser: "Palabras del parque, y un mensaje que sobra", answer: "disfrutad del paseo", warmup: true, gmNotes: warm, hints: "Tachad cada palabra que encontréis\nLeed las letras que quedan" }
            : { icon: "🔎", title: "Nature word search", location: "The meeting point, while waiting for everyone", teaser: "Words from the park, and a message left over", answer: "enjoy the walk", warmup: true, gmNotes: warm, hints: "Cross out every word you find\nRead the letters that are left" },
      },
      {
        type: "jigsaw",
        settings: { message: he ? "כמעט יוצאים" : es ? "Casi nos vamos" : "Almost off", rows: 3, cols: 3 },
        fields: he
          ? { icon: "🧩", title: "הפאזל", location: "נקודת המפגש, בזמן שמחכים לכולם", teaser: "פאזל של תשעה חלקים", answer: "כמעט יוצאים", warmup: true, gmNotes: warm, hints: "התחילו מהפינות" }
          : es
            ? { icon: "🧩", title: "El puzle", location: "El punto de encuentro, mientras esperáis a todos", teaser: "Un puzle de nueve piezas", answer: "casi nos vamos", warmup: true, gmNotes: warm, hints: "Empezad por las esquinas" }
            : { icon: "🧩", title: "The jigsaw", location: "The meeting point, while waiting for everyone", teaser: "A nine-piece jigsaw", answer: "almost off", warmup: true, gmNotes: warm, hints: "Start with the corners" },
      },
      {
        type: "letter-maze",
        settings: { message: he ? "בשולחן הפיקניק" : es ? "En la mesa de pícnic" : "At the picnic table", level: "easy" },
        fields: he
          ? { icon: "🌀", title: "המבוך", location: "הספסל הכחול", teaser: "מבוך שהדרך הנכונה בו מספרת לאן ללכת", answer: "בשולחן הפיקניק | שולחן הפיקניק", opens: "המכתב מחכה בשולחן הפיקניק", hints: "רק האותיות שעל הדרך הנכונה נחשבות" }
          : es
            ? { icon: "🌀", title: "El laberinto", location: "El banco azul", teaser: "Un laberinto cuyo camino correcto dice adónde ir", answer: "en la mesa de pícnic | la mesa de pícnic", opens: "La carta espera en la mesa de pícnic", hints: "Solo cuentan las letras del camino correcto" }
            : { icon: "🌀", title: "The maze", location: "The blue bench", teaser: "A maze whose right path says where to go", answer: "at the picnic table | the picnic table", opens: "The letter waits at the picnic table", hints: "Only the letters on the right path count" },
      },
      {
        type: "acrostic",
        settings: he
          ? { message: "גשר", heading: "הפתק בשולחן", text: "גם מי שרעב יכול לחכות עוד רגע.\nשימו לב לפרטים הקטנים בדרך.\nרק ביחד מגיעים עד הסוף." }
          : es
            ? { message: "PUENTE", heading: "La nota de la mesa", text: "Pasad despacio y mirad a vuestro alrededor.\nUna pista puede estar más cerca de lo que creéis.\nEscuchad un momento a los pájaros.\nNo hay prisa: el camino también es parte del juego.\nTodos juntos llegaréis al final.\nEl último reto os espera muy cerca." }
            : { message: "GATE", heading: "The note on the table", text: "Go slowly and look around you.\nAll the clues are closer than you think.\nTake a moment to listen to the birds.\nEvery path ends somewhere new." },
        fields: he
          ? { icon: "✉️", title: "שולחן הפיקניק", location: "שולחן הפיקניק", teaser: "פתק שמסתיר מילה אחת", answer: "גשר | הגשר", opens: "התחנה האחרונה מחכה ליד הגשר", hints: "קראו רק את האות הראשונה בכל שורה" }
          : es
            ? { icon: "✉️", title: "La mesa de pícnic", location: "La mesa de pícnic", teaser: "Una nota que esconde una palabra", answer: "puente | el puente", opens: "La última prueba espera junto al puente", hints: "Leed solo la primera letra de cada línea" }
            : { icon: "✉️", title: "The picnic table", location: "The picnic table", teaser: "A note that hides one word", answer: "gate | the gate", opens: "The last station waits by the gate", hints: "Read only the first letter of each line" },
      },
      {
        type: "codes",
        settings: { message: he ? "בתאבון" : es ? "Que aproveche" : "Enjoy your meal", code: "morse" },
        fields: he
          ? { icon: "📡", title: "האיתות", location: "שולחן הפיקניק, בזמן שהאוכל על האש", teaser: "נקודות וקווים, ומילה אחת טובה", answer: "בתאבון", warmup: true, gmNotes: warm, hints: "נקודה היא צליל קצר וקו הוא צליל ארוך\nדף המפתח מראה כל אות" }
          : es
            ? { icon: "📡", title: "La señal", location: "La mesa de pícnic, mientras se hace la comida", teaser: "Puntos y rayas, y unas palabras amables", answer: "que aproveche | buen provecho", warmup: true, gmNotes: warm, hints: "Un punto es un pitido corto y una raya, uno largo\nLa página clave muestra cada letra" }
            : { icon: "📡", title: "The signal", location: "The picnic table, while the food cooks", teaser: "Dots and dashes, and a few kind words", answer: "enjoy your meal", warmup: true, gmNotes: warm, hints: "A dot is a short beep and a dash a long one\nThe key page shows every letter" },
      },
      {
        type: "matchstick",
        settings: { code: "385", kind: "add", ops: "plus" },
        fields: he
          ? { icon: "🔥", title: "הגשר", location: "ליד הגשר", teaser: "תרגילים שגויים: מוסיפים גפרור אחד ומתקנים", answer: "385", code: "385", lockType: "digits", lockDigits: "3", opens: "הסל עם ההפתעה!", hints: "בכל תרגיל מוסיפים גפרור אחד בלבד\nהתוצאה של כל תרגיל היא ספרה אחת בקוד" }
          : es
            ? { icon: "🔥", title: "El puente", location: "Junto al puente", teaser: "Cuentas equivocadas: añadid una cerilla para arreglar cada una", answer: "385", code: "385", lockType: "digits", lockDigits: "3", opens: "¡La cesta con la sorpresa!", hints: "Añadid una sola cerilla a cada cuenta\nEl resultado de cada cuenta es una cifra del código" }
            : { icon: "🔥", title: "The gate", location: "By the gate", teaser: "Wrong sums: add one match to fix each", answer: "385", code: "385", lockType: "digits", lockDigits: "3", opens: "The basket with the surprise!", hints: "Add only one match to each sum\nEach sum's result is one digit of the code" },
      },
    ],
  };
}

/** A new event from a ready game, in the studio's language. */
export function createFromTemplate(id, lang = "he") {
  return createFromPlan(template(id, lang), lang);
}

/** A new event from a template-shaped plan (a ready game, or a quick game). */
export function createFromPlan(tpl, lang = "he") {
  const event = createEvent(tpl.name);
  if (tpl.play) event.play = { intro: "", finale: "", startCode: "", ...tpl.play };
  // The rest of the game page's fields are filled in when it is opened.
  if (tpl.page) event.page = { lang, theme: tpl.theme || "desert", ...tpl.page };
  if (tpl.placeNotes) event.placeNotes = true;
  // One of several teams' games on different routes (quick games).
  if (tpl.team) event.team = { ...tpl.team };
  // The story told at the start (a card, and the phone game's opening).
  if (tpl.story) event.story = tpl.story;
  for (const { type, settings, fields, image } of tpl.stations) {
    const station = { id: newId(), type, title: "", location: "", opens: "", ...fields };
    localStorage.setItem(stationKey(event.id, station.id), JSON.stringify(settings));
    // A station's picture (a photo jigsaw's photo). No room left: the station
    // says it has no picture, and one can be chosen again there.
    if (image) {
      try {
        localStorage.setItem(`${stationKey(event.id, station.id)}.image`, image);
      } catch {
        localStorage.removeItem(`${stationKey(event.id, station.id)}.image`);
      }
    }
    event.stations.push(station);
  }
  // A key lock names the station its key waits at, by place in the list.
  tpl.stations.forEach((x, i) => {
    if (Number.isInteger(x.keyFrom)) event.stations[i].keyAt = event.stations[x.keyFrom].id;
  });
  return event;
}

// --- Sharing: events in a file, for backup or to hand to a co-organiser -----

export const FILE_FORMAT = "outdoorescape-events";

/** The events (all, or those ids) with every station's settings and picture. */
export function exportEvents(ids = null) {
  const chosen = ids ? events.filter((e) => ids.includes(e.id)) : events;
  return {
    format: FILE_FORMAT,
    version: 1,
    exported: new Date().toISOString(),
    events: chosen.map((e) => ({
      ...JSON.parse(JSON.stringify(e)),
      stations: e.stations.map((st) => {
        const key = stationKey(e.id, st.id);
        let settings = null;
        try {
          settings = JSON.parse(localStorage.getItem(key));
        } catch {
          settings = null;
        }
        return { ...st, settings, image: localStorage.getItem(`${key}.image`) };
      }),
    })),
  };
}

/** A file name for an export: the event's name, or a dated backup. */
export function exportFileName(event) {
  const base = event ? event.name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "event" : `events-${new Date().toISOString().slice(0, 10)}`;
  return `${base}.escape.json`;
}

/** Throws if this isn't an events file. Returns its events. */
export function readEventsFile(data) {
  if (!data || data.format !== FILE_FORMAT || !Array.isArray(data.events)) throw new Error("not-events");
  for (const e of data.events) {
    if (!e || typeof e.id !== "string" || typeof e.name !== "string" || !Array.isArray(e.stations)) throw new Error("not-events");
    for (const st of e.stations) if (!st || typeof st.id !== "string" || typeof st.type !== "string") throw new Error("not-events");
  }
  return data.events;
}

/** Ids of the file's events that are already here. */
export const clashes = (list) => list.filter((e) => findEvent(e.id)).map((e) => e.id);

/**
 * Bring events in from a file. An event already here (same id) is replaced
 * when `replace`, otherwise the file's copy is added beside it.
 * Returns { added, replaced, imagesDropped }.
 */
export function importEvents(list, { replace = false } = {}) {
  const result = { added: 0, replaced: 0, imagesDropped: 0 };
  for (const incoming of list) {
    const here = findEvent(incoming.id);
    const sameIds = !here || replace;
    let at = -1;
    if (here && replace) {
      at = events.indexOf(here);
      deleteEvent(here.id);
      result.replaced++;
    } else {
      result.added++;
    }
    const event = {
      ...incoming,
      id: sameIds ? incoming.id : newId(),
      name: incoming.name,
      stationTags: incoming.stationTags !== false,
      stations: [],
    };
    const ids = new Map();
    for (const st of incoming.stations) {
      const { settings, image, ...station } = st;
      if (!sameIds) ids.set(st.id, (station.id = newId()));
      const key = stationKey(event.id, station.id);
      if (settings) localStorage.setItem(key, JSON.stringify(settings));
      if (image) {
        try {
          localStorage.setItem(`${key}.image`, image);
        } catch {
          result.imagesDropped++;
        }
      }
      event.stations.push({ title: "", location: "", opens: "", ...station });
    }
    remapKeys(event.stations, ids);
    if (at >= 0) events.splice(at, 0, event);
    else events.push(event);
  }
  return result;
}

/** Save an object as a JSON file through the browser's download. */
export function downloadJson(data, fileName) {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
