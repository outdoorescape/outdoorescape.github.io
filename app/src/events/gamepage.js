// A game's web pages, made from an event: a public page for the players and
// their families (story, what to expect, the stations without answers) and an
// organisers' page with every answer, code and hint, which is sealed with a
// passphrase before it leaves the studio (see seal.js). Both are single,
// self-contained HTML files meant for the site's games/ folder.
import themesCss from "../themes.css?raw";
import { sealedPage } from "./seal.js";
import { keyHolder, keysIn, placeOf, releaseLink, releaseOf } from "../play/gamelink.js";
import { qrPath } from "../play/qr.js";
import { symbols } from "../locks/locks.js";
import { clock, duration, summarize } from "../play/report.js";
import { shoppingList, shoppingText } from "./shopping.js";
import { imposer } from "../print/imposeCore.js";
import { morseOf } from "../play/gamelink.js";
import { morseFlasher } from "../play/morse.js";

/** Words printed on the pages themselves, in the page's language. */
const WORDS = {
  he: {
    studio: "לסטודיו",
    games: "משחקים",
    challenges: "האתגרים במשחק",
    challengesSub: "כל אחד מהם אפשר להכין בסטודיו, בחינם.",
    locks: { digits: "🔢 מנעול ספרות", letters: "🔤 מנעול אותיות", directions: "↕️ מנעול כיוונים", keypad: "🔘 מנעול לחצנים", key: "🗝️ מנעול עם מפתח", gps: "📍 נפתחת במקום עצמו", compass: "🧭 נפתחת במצפן של הטלפון" },
    play: "לשחק בטלפון",
    home: "Outdoor Escape",
    how: "איך זה עובד",
    howSub: "מה מחכה לכם ואיך המשחק בנוי.",
    factStations: (n) => `${n} תחנות`,
    factLocks: (n) => (n === 1 ? "מנעול אחד" : `${n} מנעולים`),
    factPages: (n) => `${n} כרטיסיות חידה`,
    factKinds: (n) => `${n} סוגי אתגרים`,
    factLength: (d, n) => `⏱️ ${d} (לפי ${n === 1 ? "מבחן משחק אחד" : `${n} מבחני משחק`})`,
    ptTooSlow: "💡 איטית בהרבה משאר התחנות: שווה להוסיף רמז או להקל את החידה.",
    orgLead: "כל הפתרונות, הקודים והרמזים, איפה כל כרטיס ומפתח, ובסוף רשימת הכנות. התשובות מוסתרות: הקישו עליהן כדי לראות.",
    summarySub: "הקישו על תשובה או קוד כדי לחשוף אותם.",
    stationsOrgSub: "תחנה אחרי תחנה: האתגר, איפה מניחים כל דף, התשובה, ובודק קוד למנעול.",
    showAll: "👁 להציג את כל התשובות",
    hideAll: "🙈 להסתיר את התשובות",
    tapToShow: "הקישו כדי לראות",
    tryCode: "לנסות קוד",
    release: "קוד הפתיחה",
    releaseNfc: "התחנה מוחבאת בתג NFC: השחקנים נוגעים בו עם הטלפון. ה־QR הזה מחזיק את אותו קישור, למקרה שהתג אבד.",
    releaseTags: "תגים שכבר במקום ופותחים אותה (בכרום באנדרואיד)",
    releaseHow: "השחקנים מקלידים את הקוד בטלפון, או סורקים את ה־QR (אפשר מהמסך הזה). אותו QR נמצא גם בדף כרטיסי ה־QR, לתלייה במקום.",
    tryButton: "🔓 לנסות",
    opened: "🔓 נפתח!",
    notThis: "🔒 לא הקוד הזה",
    places: "איפה הדפים",
    pageN: (k) => `דף ${k}`,
    keyAt: (name) => `המפתח מחכה ב${name}`,
    keysHere: (list) => `כאן מחכה המפתח לתחנה ${list}`,
    cards: "הכרטיסים",
    cardsSub: "כל דפי המשחק כמו שהם מודפסים. דפי הפתרון מסומנים במסגרת צהובה.",
    puzzlePage: "דף לשחקנים",
    keyPage: "פתרון",
    prepAll: "הכנות ובטיחות",
    locksHead: "מנעולים",
    shopHead: "מה לקנות ולהביא",
    ptHead: "⏱️ ממבחני המשחק",
    ptSub: (n) => `${n === 1 ? "מבחן משחק אחד" : `${n} מבחני משחק`}: הזמן החציוני בכל תחנה, וכמה רמזים ותשובות שגויות בממוצע.`,
    ptTime: "זמן",
    ptHints: "רמזים",
    ptWrong: "שגויות",
    ptTotal: "כל המשחק",
    ptSlowest: "🐢 הכי איטית",
    locksBuy: "צריך להכין:",
    lockKind: (type, size) =>
      ({ digits: `🔢 מנעול ${size} ספרות`, letters: `🔤 מנעול ${size} אותיות`, directions: "↕️ מנעול כיוונים", keypad: `🔘 מנעול לחצנים (${size} לחיצות)`, key: "🗝️ מנעול עם מפתח" })[type],
    lockCloses: (what) => `נועל את ${what}`,
    lockSet: "מכוונים ל־",
    lockKey: (name) => `המפתח מחכה ב${name}`,
    lockReuse: (name) => `אותו מנעול כמו ב${name}, מכוונים מחדש אחרי שנפתח`,
    stations: "מהלך המשחק",
    stationsSub: "בלי פתרונות ובלי קודים: אלה נמצאים רק בדף המארגנים.",
    station: (n) => `תחנה ${n}`,
    bring: "מה להביא",
    safety: "בטיחות:",
    forOrganisers: "למארגנים",
    organisersText: "בדף המארגנים יש את כל הפתרונות, הקודים והרמזים, וההכנות. הוא נעול בסיסמה כדי שהשחקנים לא יציצו.",
    orgHas: (list) => `דף המארגנים כולל ${list}. הוא נעול בסיסמה כדי שהשחקנים לא יציצו.`,
    orgItems: { answers: "את הפתרונות והקודים", hints: "רמזים", places: "איפה תולים כל כרטיס", keys: "איפה כל מפתח", cards: "את כל הכרטיסיות להדפסה", tester: "בודק קודים למנעולים", locks: "רשימת מנעולים", shopping: "רשימת קניות", prep: "צ'ק־ליסט הכנות", timeline: "לוח זמנים" },
    and: (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} ו${list[list.length - 1]}`),
    checkDone: "הושלמו",
    checkReset: "איפוס סימונים",
    organisersButton: "🔐 לדף המארגנים",
    ownGame: "לבנות משחק משלכם",
    orgTitle: "דף המארגנים",
    orgWarning: "הדף הזה מיועד למארגנים בלבד: יש בו את כל הפתרונות.",
    prep: "הכנות",
    timeline: "לוח זמנים",
    notes: "הערות",
    answer: "תשובה",
    code: "קוד",
    opens: "פותח",
    where: "איפה",
    challenge: "האתגר",
    hints: "רמזים",
    hint: (n) => `רמז ${n}`,
    gmNotes: "למנחה",
    morse: "📡 מורס",
    morseButton: "🔦 לאותת מהטלפון",
    morseHint: "המסך מהבהב את האותות שוב ושוב: מכוונים אותו אל השחקנים מרחוק. אפשר להוסיף צפצוף, ובחלק מהטלפונים גם את הפנס.",
    morseWords: { title: "מכוונים את הטלפון אל השחקנים", stop: "■ עצירה", pause: "⏸ הפסקה", resume: "▶ להמשיך", paused: "בהפסקה", sound: "🔊 צפצוף", torch: "🔦 פנס", slow: "🐢 לאט", medium: "רגיל", fast: "🐇 מהר", noTorch: "בטלפון הזה אי אפשר להדליק את הפנס מהדפדפן. המסך מהבהב במקומו.", round: "סבב {n}" },
    summary: "כל הקודים במבט אחד",
    publicPage: "הדף הציבורי",
    updated: (when) => `עודכן לאחרונה: ${when}`,
    print: "הדפסה",
    links: "קישורים",
    pack: "🖨 חבילת הדפסה",
    packText: "כל הדפים של המשחק, תחנה אחרי תחנה, מוכנים להדפסה כמו בסטודיו.",
    packCount: (p, k) => `${p} דפים לשחקנים · ${k} דפי פתרון`,
    packAll: "🖨 להדפיס הכול",
    packPuzzles: "רק דפי השחקנים",
    packKeys: "רק דפי הפתרון",
    packDay: "📋 דף ליום המשחק",
    packLabels: "🏷️ תוויות לקופסאות",
    packPlayersText: "דפי החידות של המשחק, תחנה אחרי תחנה, מוכנים להדפסה. אין בהם פתרונות.",
    packPages: (n) => (n === 1 ? "דף אחד" : `${n} דפים`),
    packPrintPlayers: "🖨 להדפיס את דפי המשחק",
  },
  en: {
    studio: "Studio",
    games: "Games",
    challenges: "The challenges in this game",
    challengesSub: "Each one can be made in the studio, for free.",
    locks: { digits: "🔢 Number lock", letters: "🔤 Letter lock", directions: "↕️ Directional lock", keypad: "🔘 Push-button lock", key: "🗝️ Key lock", gps: "📍 Opens at the place itself", compass: "🧭 Opens with the phone's compass" },
    play: "Play on your phone",
    home: "Outdoor Escape",
    how: "How it works",
    howSub: "What awaits you and how the game is built.",
    factStations: (n) => `${n} stations`,
    factLocks: (n) => (n === 1 ? "1 lock" : `${n} locks`),
    factPages: (n) => `${n} puzzle cards`,
    factKinds: (n) => `${n} kinds of challenge`,
    factLength: (d, n) => `⏱️ ${d} (from ${n === 1 ? "1 playtest" : `${n} playtests`})`,
    ptTooSlow: "💡 Much slower than the other stations: worth another hint or an easier puzzle.",
    orgLead: "Every answer, code and hint, where each card and key goes, and a checklist at the end. Answers are hidden: tap one to see it.",
    summarySub: "Tap an answer or a code to reveal it.",
    stationsOrgSub: "Station by station: the challenge, where each page goes, the answer, and a code tester for the lock.",
    showAll: "👁 Show every answer",
    hideAll: "🙈 Hide the answers",
    tapToShow: "Tap to show",
    tryCode: "Try a code",
    release: "Opening code",
    releaseNfc: "The station is hidden in an NFC tag: players touch it with the phone. This QR holds the same link, in case the tag goes missing.",
    releaseTags: "Tags already in place that open it (Chrome on Android)",
    releaseHow: "Players type the code on their phone, or scan the QR (this screen will do). The same QR is on the QR cards page, to hang at the place.",
    tryButton: "🔓 Try",
    opened: "🔓 It opens!",
    notThis: "🔒 Not this code",
    places: "Where the pages go",
    pageN: (k) => `page ${k}`,
    keyAt: (name) => `The key waits at ${name}`,
    keysHere: (list) => `The key for station ${list} waits here`,
    cards: "The cards",
    cardsSub: "Every page of the game as it prints. Answer keys have a yellow frame.",
    puzzlePage: "Players' page",
    keyPage: "Answer key",
    prepAll: "Preparations and safety",
    locksHead: "Locks",
    shopHead: "What to get and bring",
    ptHead: "⏱️ From the playtests",
    ptSub: (n) => `${n === 1 ? "1 playtest" : `${n} playtests`}: the median time at each station, and how many hints and wrong answers on average.`,
    ptTime: "Time",
    ptHints: "Hints",
    ptWrong: "Wrong",
    ptTotal: "The whole game",
    ptSlowest: "🐢 slowest",
    locksBuy: "You need:",
    lockKind: (type, size) =>
      ({ digits: `🔢 ${size}-digit lock`, letters: `🔤 ${size}-letter lock`, directions: "↕️ Directional lock", keypad: `🔘 Push-button lock (${size} presses)`, key: "🗝️ Key lock" })[type],
    lockCloses: (what) => `locks ${what}`,
    lockSet: "Set to ",
    lockKey: (name) => `the key waits at ${name}`,
    lockReuse: (name) => `the same lock as ${name}, reset once that one is open`,
    stations: "The game, stage by stage",
    stationsSub: "No answers and no codes here: those are only on the organisers' page.",
    station: (n) => `Station ${n}`,
    bring: "What to bring",
    safety: "Safety:",
    forOrganisers: "For organisers",
    organisersText: "The organisers' page has every answer, code and hint, and the preparations. It's locked with a passphrase so players can't peek.",
    orgHas: (list) => `The organisers' page has ${list}. It's locked with a passphrase so players can't peek.`,
    orgItems: { answers: "the answers and codes", hints: "hints", places: "where each card hangs", keys: "where each key waits", cards: "every card to print", tester: "a code tester for the locks", locks: "a list of the locks", shopping: "a shopping list", prep: "a preparations checklist", timeline: "a timeline" },
    and: (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`),
    checkDone: "done",
    checkReset: "Clear the ticks",
    organisersButton: "🔐 Organisers' page",
    ownGame: "Build your own game",
    orgTitle: "Organisers' page",
    orgWarning: "This page is for organisers only: it holds every answer.",
    prep: "Preparations",
    timeline: "Timeline",
    notes: "Notes",
    answer: "Answer",
    code: "Code",
    opens: "Opens",
    where: "Where",
    challenge: "Challenge",
    hints: "Hints",
    hint: (n) => `Hint ${n}`,
    gmNotes: "For the game master",
    morse: "📡 Morse",
    morseButton: "🔦 Flash it from the phone",
    morseHint: "The screen flashes the signals over and over: point it at the players from afar. A beep can go with it, and on some phones the flashlight.",
    morseWords: { title: "Point the phone at the players", stop: "■ Stop", pause: "⏸ Pause", resume: "▶ Go on", paused: "Paused", sound: "🔊 Beep", torch: "🔦 Flashlight", slow: "🐢 Slow", medium: "Normal", fast: "🐇 Fast", noTorch: "This phone doesn't let the browser turn on the flashlight. The screen flashes instead.", round: "Round {n}" },
    summary: "Every code at a glance",
    publicPage: "The public page",
    updated: (when) => `Last updated: ${when}`,
    print: "Print",
    links: "Links",
    pack: "🖨 Print pack",
    packText: "Every page of the game, station by station, ready to print as in the studio.",
    packCount: (p, k) => `${p} players' pages · ${k} answer-key pages`,
    packAll: "🖨 Print everything",
    packPuzzles: "Players' pages only",
    packKeys: "Answer keys only",
    packDay: "📋 Game day sheet",
    packLabels: "🏷️ Box labels",
    packPlayersText: "The game's puzzle pages, station by station, ready to print. No answers on them.",
    packPages: (n) => (n === 1 ? "1 page" : `${n} pages`),
    packPrintPlayers: "🖨 Print the game's pages",
  },
  // The public page speaks to the players ("vosotros"), the organisers' page
  // to the organiser ("tú").
  es: {
    studio: "Estudio",
    games: "Juegos",
    challenges: "Los desafíos de este juego",
    challengesSub: "Cada uno se puede crear en el estudio, gratis.",
    locks: { digits: "🔢 Candado de números", letters: "🔤 Candado de letras", directions: "↕️ Candado de direcciones", keypad: "🔘 Candado de botones", key: "🗝️ Candado con llave", gps: "📍 Se abre en el lugar mismo", compass: "🧭 Se abre con la brújula del móvil" },
    play: "Jugar en el móvil",
    home: "Outdoor Escape",
    how: "Cómo funciona",
    howSub: "Lo que os espera y cómo está montado el juego.",
    factStations: (n) => `${n} estaciones`,
    factLocks: (n) => (n === 1 ? "1 candado" : `${n} candados`),
    factPages: (n) => `${n} tarjetas de acertijos`,
    factKinds: (n) => `${n} tipos de desafío`,
    factLength: (d, n) => `⏱️ ${d} (según ${n === 1 ? "1 prueba de juego" : `${n} pruebas de juego`})`,
    ptTooSlow: "💡 Mucho más lenta que las demás estaciones: conviene añadir una pista o facilitar el acertijo.",
    orgLead: "Cada respuesta, código y pista, dónde va cada tarjeta y cada llave, y una lista de verificación al final. Las respuestas están ocultas: pulsa una para verla.",
    summarySub: "Pulsa una respuesta o un código para verlo.",
    stationsOrgSub: "Estación por estación: el desafío, dónde va cada página, la respuesta y un probador de códigos para el candado.",
    showAll: "👁 Mostrar todas las respuestas",
    hideAll: "🙈 Ocultar las respuestas",
    tapToShow: "Pulsa para ver",
    tryCode: "Probar un código",
    release: "Código de apertura",
    releaseNfc: "La estación está escondida en una etiqueta NFC: los jugadores la tocan con el móvil. Este QR guarda el mismo enlace, por si la etiqueta desaparece.",
    releaseTags: "Etiquetas que ya están en su sitio y la abren (Chrome en Android)",
    releaseHow: "Los jugadores escriben el código en su móvil o escanean el QR (sirve esta pantalla). El mismo QR está en la página de tarjetas QR, para colgarlo en el lugar.",
    tryButton: "🔓 Probar",
    opened: "🔓 ¡Se abre!",
    notThis: "🔒 No es este código",
    places: "Dónde van las páginas",
    pageN: (k) => `página ${k}`,
    keyAt: (name) => `La llave espera en ${name}`,
    keysHere: (list) => `Aquí espera la llave de la estación ${list}`,
    cards: "Las tarjetas",
    cardsSub: "Cada página del juego tal como se imprime. Las soluciones tienen un marco amarillo.",
    puzzlePage: "Página de jugadores",
    keyPage: "Solución",
    prepAll: "Preparativos y seguridad",
    locksHead: "Candados",
    shopHead: "Qué conseguir y llevar",
    ptHead: "⏱️ De las pruebas de juego",
    ptSub: (n) => `${n === 1 ? "1 prueba de juego" : `${n} pruebas de juego`}: el tiempo mediano en cada estación y cuántas pistas y respuestas erróneas en promedio.`,
    ptTime: "Tiempo",
    ptHints: "Pistas",
    ptWrong: "Erróneas",
    ptTotal: "Todo el juego",
    ptSlowest: "🐢 la más lenta",
    locksBuy: "Necesitas:",
    lockKind: (type, size) =>
      ({ digits: `🔢 Candado de ${size} dígitos`, letters: `🔤 Candado de ${size} letras`, directions: "↕️ Candado de direcciones", keypad: `🔘 Candado de botones (${size} pulsaciones)`, key: "🗝️ Candado con llave" })[type],
    lockCloses: (what) => `cierra ${what}`,
    lockSet: "Ajustar a ",
    lockKey: (name) => `la llave espera en ${name}`,
    lockReuse: (name) => `el mismo candado que en ${name}, que se vuelve a ajustar cuando ese se abra`,
    stations: "El juego, etapa por etapa",
    stationsSub: "Aquí no hay respuestas ni códigos: solo están en la página de organizadores.",
    station: (n) => `Estación ${n}`,
    bring: "Qué llevar",
    safety: "Seguridad:",
    forOrganisers: "Para organizadores",
    organisersText: "La página de organizadores tiene cada respuesta, código y pista, y los preparativos. Está protegida con una contraseña para que los jugadores no espíen.",
    orgHas: (list) => `La página de organizadores tiene ${list}. Está protegida con una contraseña para que los jugadores no espíen.`,
    orgItems: { answers: "las respuestas y los códigos", hints: "pistas", places: "dónde se cuelga cada tarjeta", keys: "dónde espera cada llave", cards: "todas las tarjetas para imprimir", tester: "un probador de códigos para los candados", locks: "una lista de los candados", shopping: "una lista de la compra", prep: "una lista de preparativos", timeline: "un horario" },
    and: (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} y ${list[list.length - 1]}`),
    checkDone: "listas",
    checkReset: "Borrar las marcas",
    organisersButton: "🔐 Página de organizadores",
    ownGame: "Cread vuestro propio juego",
    orgTitle: "Página de organizadores",
    orgWarning: "Esta página es solo para organizadores: tiene todas las respuestas.",
    prep: "Preparativos",
    timeline: "Horario",
    notes: "Notas",
    answer: "Respuesta",
    code: "Código",
    opens: "Abre",
    where: "Dónde",
    challenge: "Desafío",
    hints: "Pistas",
    hint: (n) => `Pista ${n}`,
    gmNotes: "Para quien dirige el juego",
    morse: "📡 Morse",
    morseButton: "🔦 Emitirlo desde el móvil",
    morseHint: "La pantalla parpadea las señales una y otra vez: apúntala a los jugadores desde lejos. Se puede añadir un pitido y, en algunos móviles, la linterna.",
    morseWords: { title: "Apunta el móvil hacia los jugadores", stop: "■ Detener", pause: "⏸ Pausa", resume: "▶ Seguir", paused: "En pausa", sound: "🔊 Pitido", torch: "🔦 Linterna", slow: "🐢 Lento", medium: "Normal", fast: "🐇 Rápido", noTorch: "Este móvil no deja que el navegador encienda la linterna. En su lugar parpadea la pantalla.", round: "Ronda {n}" },
    summary: "Todos los códigos de un vistazo",
    publicPage: "La página pública",
    updated: (when) => `Última actualización: ${when}`,
    print: "Imprimir",
    links: "Enlaces",
    pack: "🖨 Paquete de impresión",
    packText: "Todas las páginas del juego, estación por estación, listas para imprimir como en el estudio.",
    packCount: (p, k) => `${p} páginas de jugadores · ${k} páginas de soluciones`,
    packAll: "🖨 Imprimir todo",
    packPuzzles: "Solo las páginas de jugadores",
    packKeys: "Solo las soluciones",
    packDay: "📋 Hoja del día del juego",
    packLabels: "🏷️ Etiquetas para las cajas",
    packPlayersText: "Las páginas de acertijos del juego, estación por estación, listas para imprimir. No tienen respuestas.",
    packPages: (n) => (n === 1 ? "1 página" : `${n} páginas`),
    packPrintPlayers: "🖨 Imprimir las páginas del juego",
  },
};

/** A challenge as the public page shows it, from the studio's list. */
export function challengeLookup(challenges, lang) {
  return (type) => {
    const c = challenges.find((x) => x.id === type);
    return c ? { id: c.id, icon: c.icon, name: c.name[lang] || c.name.en } : null;
  };
}

/** The page fields an event starts with. */
export function pageDefaults(lang = "he") {
  return {
    lang,
    theme: "sandstone",
    where: "",
    fileName: "",
    badge: "",
    title: "",
    lead: "",
    facts: "",
    cards: "",
    showLength: true,
    howSub: "",
    orgText: "",
    showStations: true,
    bring: "",
    safety: "",
    links: "",
    prep: "",
    timeline: "",
    notes: "",
    passphrase: "",
  };
}

/** The station fields used by the pages (kept on the station itself). */
export const STATION_PAGE_FIELDS = ["icon", "teaser", "answer", "code", "hints", "gmNotes"];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const lines = (s) => String(s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const safeUrl = (u) => (/^(https?:|mailto:|\.{0,2}\/|[\w-]+\.html)/i.test(u.trim()) ? u.trim() : "");

/**
 * Plain text to HTML: blank lines start paragraphs, web addresses become
 * links, and [words](address) puts a link on those words.
 */
const LINKS = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g;
export function richText(text) {
  return String(text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const html = esc(p)
        .replace(LINKS, (m, label, url) => `<a href="${url || m}" target="_blank" rel="noopener">${label || m}</a>`)
        .replace(/\n/g, "<br />");
      return `<p>${html}</p>`;
    })
    .join("\n");
}

/** "a | b | c" lines, split and trimmed. */
const parts = (line, n) => {
  const p = line.split("|").map((x) => x.trim());
  while (p.length < n) p.push("");
  return p;
};

/** File names for the two pages, from the page's setting or the event's name. */
export function fileNames(event) {
  const raw = (event.page?.fileName || event.name || "").toLowerCase();
  const base =
    raw
      .replace(/\.html$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "game";
  return { publicFile: `${base}.html`, organiserFile: `${base}-organisers.html` };
}

// Contour lines for the hero band, like the Timna page's: a few gentle waves.
const CONTOURS = (() => {
  const paths = [];
  for (let k = 0; k < 7; k++) {
    const y = 40 + k * 55;
    const a = 18 + (k % 3) * 10;
    paths.push(`M-20 ${y} C 200 ${y - a}, 380 ${y + a}, 600 ${y} S 1000 ${y - a}, 1220 ${y + a / 2}`);
  }
  return `<svg class="contours" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true">${paths.map((d) => `<path d="${d}" />`).join("")}</svg>`;
})();

// What a shared link shows (WhatsApp, Telegram, Facebook…): title,
// description, the game's picture and its address.
function shareTags(title, share) {
  if (!share) return "";
  const tags = [
    ["og:type", "website"],
    ["og:site_name", "Outdoor Escape"],
    ["og:title", title],
    ["og:description", share.description || ""],
    ["og:url", share.url || ""],
    ["og:image", share.image || ""],
    ["og:image:width", share.image ? "1200" : ""],
    ["og:image:height", share.image ? "630" : ""],
  ].filter(([, v]) => v);
  return [
    share.description ? `<meta name="description" content="${esc(share.description)}" />` : "",
    ...tags.map(([k, v]) => `<meta property="${k}" content="${esc(v)}" />`),
    `<meta name="twitter:card" content="${share.image ? "summary_large_image" : "summary"}" />`,
  ]
    .filter(Boolean)
    .join("\n");
}

function head(page, title, { root = "../", extraCss = "", share = null } = {}) {
  const dir = page.lang === "he" ? "rtl" : "ltr";
  return `<!DOCTYPE html>
<html lang="${page.lang}" dir="${dir}" data-theme="${esc(page.theme || "sandstone")}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
${shareTags(title, share)}
<link rel="icon" href="${esc(root)}brand/outdoorescape-mark.svg" type="image/svg+xml" />
<link rel="stylesheet" href="${esc(root)}fonts/fonts.css" />
<style>
${themesCss}
  :root { --line: color-mix(in srgb, var(--ink-muted) 22%, var(--bg-surface)); --shadow: 0 1px 2px rgb(38 32 29 / 0.05), 0 10px 24px -14px rgb(38 32 29 / 0.28); }
  [data-theme="sandstone"] { --line: #e2c9b5; }
  @page { size: A4 portrait; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg-canvas) var(--texture, none); color: var(--ink-primary); font: 16px/1.65 "Heebo", system-ui, "Segoe UI", Arial, sans-serif; }
  h1, h2, h3, .brand { font-family: "Rubik", "Heebo", system-ui, sans-serif; }
  a { color: inherit; }
  .wrap { max-width: 1000px; margin: 0 auto; padding: 0 20px; }
  header.top { border-bottom: 1px solid var(--line); background: color-mix(in srgb, var(--bg-canvas) 92%, transparent); backdrop-filter: blur(6px); position: sticky; top: 0; z-index: 5; }
  header.top .wrap { display: flex; align-items: center; gap: 16px; min-height: 58px; flex-wrap: wrap; }
  .brand { font-weight: 800; text-decoration: none; display: inline-flex; align-items: center; gap: 9px; }
  .brand .mark { border-radius: 8px; display: block; }
  .spacer { flex: 1; }
  header.top nav.links { display: flex; gap: 16px; font-weight: 600; }
  .crumbs { font-size: 14px; color: var(--ink-muted); padding: 10px 0; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .crumbs a { color: var(--accent-primary); text-decoration: none; font-weight: 600; }
  .crumbs a:hover { text-decoration: underline; }
  .hero { position: relative; overflow: hidden; background: var(--bg-inverse); color: var(--ink-inverse); padding: 64px 0 68px; }
  .hero .wrap { position: relative; }
  .contours { position: absolute; inset: 0; width: 100%; height: 100%; }
  .contours path { fill: none; stroke: var(--accent-highlight); stroke-opacity: 0.22; stroke-width: 1.4; }
  .badge { display: inline-block; padding: 4px 14px; border-radius: 99px; background: color-mix(in srgb, var(--accent-highlight) 22%, transparent); color: var(--accent-highlight); font-size: 13px; font-weight: 800; margin-bottom: 14px; }
  h1 { font-size: clamp(34px, 6vw, 58px); line-height: 1.08; margin: 0 0 16px; font-weight: 800; letter-spacing: -0.01em; }
  .lead { font-size: 18px; max-width: 660px; margin: 0 0 26px; opacity: 0.88; }
  .lead p { margin: 0 0 10px; }
  .facts { display: flex; flex-wrap: wrap; gap: 10px; }
  .fact { padding: 9px 16px; border-radius: 12px; background: color-mix(in srgb, var(--ink-inverse) 8%, transparent); border: 1px solid color-mix(in srgb, var(--ink-inverse) 16%, transparent); font-size: 14px; font-weight: 600; }
  .fact b { color: var(--accent-highlight); font-weight: 800; }
  .play { margin: 0 0 24px; }
  section { padding: 52px 0 6px; }
  h2 { font-size: 28px; margin: 0 0 6px; font-weight: 800; }
  .sub { color: var(--ink-muted); margin: 0 0 24px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; }
  .card { background: var(--bg-card); border: 1px solid var(--line); border-radius: 18px; padding: 20px; box-shadow: var(--shadow); }
  .card .icon { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center; font-size: 24px; background: color-mix(in srgb, var(--accent-highlight) 14%, var(--bg-card)); }
  .card h3 { font-size: 18px; margin: 12px 0 6px; }
  .card p { margin: 0; color: var(--ink-muted); font-size: 15px; }
  ol.day { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 16px; position: relative; }
  ol.day::before { content: ""; position: absolute; inset-inline-start: 38px; top: 20px; bottom: 20px; border-inline-start: 2px dashed color-mix(in srgb, var(--accent-primary) 35%, transparent); }
  ol.day li { position: relative; display: flex; gap: 18px; align-items: flex-start; background: var(--bg-card); border: 1px solid var(--line); border-radius: 18px; padding: 18px; box-shadow: var(--shadow); }
  .lock { flex: none; width: 42px; height: 54px; border-radius: 12px; background: color-mix(in srgb, var(--accent-primary) 10%, var(--bg-card)); border: 1px solid color-mix(in srgb, var(--accent-primary) 25%, var(--bg-card)); display: grid; place-items: center; align-content: center; text-align: center; font-weight: 800; color: var(--accent-primary); line-height: 1.1; }
  .lock span { font-size: 20px; display: block; }
  ol.day h3 { margin: 0 0 4px; font-size: 19px; }
  ol.day p { margin: 0; color: var(--ink-muted); font-size: 15px; }
  .when { color: var(--accent-primary); font-weight: 700; font-size: 13px; display: block; margin-bottom: 2px; }
  ul.plain { margin: 0; padding-inline-start: 22px; }
  .note { background: color-mix(in srgb, var(--accent-secondary) 9%, var(--bg-card)); border: 1px solid color-mix(in srgb, var(--accent-secondary) 28%, var(--bg-card)); border-radius: 18px; padding: 18px 20px; }
  .note p { margin: 0 0 6px; }
  .note strong { color: var(--accent-secondary); }
  .org { margin: 52px 0 60px; background: var(--bg-inverse); color: var(--ink-inverse); border-radius: 22px; padding: 30px; display: flex; flex-wrap: wrap; gap: 20px; align-items: center; justify-content: space-between; position: relative; overflow: hidden; }
  .org h2 { font-size: 24px; }
  .org p { margin: 0; opacity: 0.82; max-width: 520px; }
  .org .btn.ghost { border-color: color-mix(in srgb, var(--ink-inverse) 60%, transparent); }
  .btns { display: flex; flex-wrap: wrap; gap: 10px; }
  .btn { display: inline-block; padding: 12px 20px; border-radius: 14px; font-weight: 700; text-decoration: none; border: 0; font: inherit; font-weight: 700; cursor: pointer; }
  .btn.primary { background: var(--accent-primary); color: var(--on-accent); box-shadow: 0 8px 18px -10px var(--accent-primary); }
  .btn.ghost { border: 2px solid currentColor; background: transparent; color: inherit; }
  .btn.small { padding: 7px 14px; font-size: 14px; border-radius: 10px; }
  footer { border-top: 1px solid var(--line); padding: 20px 0 30px; color: var(--ink-muted); font-size: 14px; margin-top: 40px; }
  .ltr { direction: ltr; unicode-bidi: isolate; display: inline-block; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px !important; }
  .tag { font-size: 12.5px; font-weight: 600; padding: 3px 11px; border-radius: 99px; background: var(--bg-surface); color: var(--ink-primary); border: 1px solid var(--line); }
  .tag.lockt { background: color-mix(in srgb, var(--accent-secondary) 10%, var(--bg-card)); border-color: color-mix(in srgb, var(--accent-secondary) 30%, var(--bg-card)); color: var(--accent-secondary); }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; }
  .chip { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 14px; background: var(--bg-card); border: 1px solid var(--line); text-decoration: none; font-weight: 600; box-shadow: var(--shadow); }
  .chip:hover { border-color: var(--accent-primary); }
  .chip span { font-size: 20px; }
  @media (max-width: 600px) {
    .hero { padding: 44px 0 48px; }
    ol.day::before { inset-inline-start: 34px; }
    ol.day li { padding: 14px; gap: 12px; }
    .org { padding: 22px; }
  }
${extraCss}
</style>
</head>`;
}

// A station's answers (each one a "|" allows) and code, as they'd show in text.
function secretTexts(st) {
  return [...String(st.answer || "").split("|"), st.code || ""].map((x) => x.trim().toLowerCase()).filter((x) => x.length >= 3);
}
/**
 * Where a station waits, for the public page: left out when it would give
 * away an answer or a code. In a chain, where a station waits is often the
 * answer of the one before it.
 */
function publicLocation(event, st) {
  const where = String(st.location || "").trim();
  const text = where.toLowerCase();
  return where && !event.stations.some((o) => secretTexts(o).some((x) => text.includes(x))) ? where : "";
}

function stationList(event) {
  return event.stations.filter((st) => st.title || st.teaser || publicLocation(event, st));
}

const lockTypeOfStation = (st) => st.lockType || (parseInt(st.lockDigits, 10) ? "digits" : "none");
const PHYSICAL = new Set(["digits", "letters", "directions", "keypad", "key"]);

/** A fact with its number picked out, as on the Timna page: "<b>4</b> locked pouches". */
const factHtml = (f) => esc(f).replace(/(^|\s)(\d[\d.,:–\-+]*[a-z]?)/i, (m, a, n) => `${a}<b>${n}</b>`);

/** The public page: no answers, no codes, no hints. */
/**
 * root: where the main site is from this page ("../" from its games/ folder).
 * playUrl: a link to play the game on the phone, when it's published.
 * gallery: the games gallery's address, for the breadcrumbs.
 * challengeOf(type): { id, icon, name } of a station's challenge, in the page's language.
 * share: { url, image, description } for a shared link's preview.
 */
/** dd/mm/YYYY HH:MM, the same in every language (the publisher's local time). */
export function stamp(at) {
  const d = new Date(at);
  const two = (n) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** "Last updated: …": when the game itself last changed. */
function updatedLine(event, w) {
  if (!event.updated) return "";
  return ` · <span class="updated" dir="auto">${esc(w.updated(`\u2066${stamp(event.updated)}\u2069`))}</span>`;
}

export function buildPublicPage(
  event,
  { organiserFile = fileNames(event).organiserFile, withOrganisers = true, root = "../", playUrl = "", gallery = "", challengeOf = () => null, pack = null, share = null } = {},
) {
  const page = { ...pageDefaults(), ...event.page };
  const w = WORDS[page.lang] || WORDS.en;
  const title = page.title || event.name;
  const cards = lines(page.cards).map((l) => parts(l, 3));
  const links = lines(page.links).map((l) => parts(l, 2)).filter(([, u]) => safeUrl(u));
  const stations = page.showStations ? stationList(event) : [];
  // The game's challenges, each once, in the order they first come.
  const kinds = [];
  for (const st of event.stations) {
    const c = challengeOf(st.type);
    if (c && !kinds.some((k) => k.id === c.id)) kinds.push(c);
  }
  const sep = page.lang === "he" ? "‹" : "›";
  const lockOf = (st) => w.locks[lockTypeOfStation(st)] || "";
  // The organisers' own facts, or else what the game itself can tell.
  let facts = lines(page.facts);
  if (!facts.length) {
    const locks = event.stations.filter((st) => PHYSICAL.has(lockTypeOfStation(st))).length;
    const pages = (pack?.stations || []).flat().filter((s) => (s.role || "puzzle") === "puzzle").length;
    facts = [w.factStations(event.stations.length), locks ? w.factLocks(locks) : "", pages ? w.factPages(pages) : "", kinds.length ? w.factKinds(kinds.length) : ""].filter(Boolean);
  }
  // How long the game takes, measured in its playtests.
  const tested = summarize(event.playtests, event.stations.length);
  if (page.showLength !== false && tested.total != null) facts = [w.factLength(duration(tested.total, page.lang), tested.count), ...facts];
  return `${head(page, title, { root, share })}
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="${esc(root)}"><img class="mark" src="${esc(root)}brand/outdoorescape-mark.svg" alt="" width="30" height="30" />${w.home}</a><span class="spacer"></span>
  <nav class="links">${gallery ? `<a href="${esc(gallery)}">${w.games}</a>` : ""}<a href="${esc(root)}studio.html">${w.studio}</a></nav>
</div></header>
<div class="wrap"><nav class="crumbs" aria-label="breadcrumbs">
  <a href="${esc(root)}">${w.home}</a> ${sep}${gallery ? ` <a href="${esc(gallery)}">${w.games}</a> ${sep}` : ""} <span>${esc(title)}</span>
</nav></div>

<div class="hero">${CONTOURS}<div class="wrap">
  ${page.badge ? `<span class="badge">${esc(page.badge)}</span>` : ""}
  <h1>${esc(title)}</h1>
  ${page.lead ? `<div class="lead">${richText(page.lead)}</div>` : ""}
  ${playUrl ? `<p class="play"><a class="btn primary" href="${esc(playUrl)}">📱 ${w.play}</a></p>` : ""}
  ${facts.length ? `<div class="facts">${facts.map((f) => `<span class="fact">${factHtml(f)}</span>`).join("")}</div>` : ""}
</div></div>

<main class="wrap">
${
  cards.length
    ? `  <section>
    <h2>${w.how}</h2>
    <p class="sub">${esc(page.howSub.trim() || w.howSub)}</p>
    <div class="grid">
${cards.map(([icon, h, p]) => `      <div class="card">${icon ? `<div class="icon">${esc(icon)}</div>` : ""}<h3>${esc(h)}</h3>${p ? `<p>${esc(p)}</p>` : ""}</div>`).join("\n")}
    </div>
  </section>`
    : ""
}
${
  stations.length
    ? `  <section>
    <h2>${w.stations}</h2>
    <p class="sub">${w.stationsSub}</p>
    <ol class="day">
${stations
  .map((st, i) => {
    const c = challengeOf(st.type);
    const lock = lockOf(st);
    const tags = [c ? `<span class="tag">${esc(`${c.icon} ${c.name}`)}</span>` : "", lock ? `<span class="tag lockt">${esc(lock)}</span>` : ""].filter(Boolean);
    return `      <li><div class="lock"><span>${esc(st.icon || "🔒")}</span>${i + 1}</div><div>
        ${publicLocation(event, st) ? `<span class="when">📍 ${esc(publicLocation(event, st))}</span>` : ""}
        <h3>${esc(st.title || w.station(i + 1))}</h3>
        ${st.teaser ? `<p>${esc(st.teaser)}</p>` : ""}
        ${tags.length ? `<p class="tags">${tags.join("")}</p>` : ""}
      </div></li>`;
  })
  .join("\n")}
    </ol>
  </section>`
    : ""
}
${
  kinds.length
    ? `  <section>
    <h2>${w.challenges}</h2>
    <p class="sub">${w.challengesSub}</p>
    <div class="chips">
${kinds.map((c) => `      <a class="chip" href="${esc(root)}studio.html#/${esc(c.id)}"><span>${esc(c.icon)}</span>${esc(c.name)}</a>`).join("\n")}
    </div>
  </section>`
    : ""
}
${lines(page.bring).length ? `  <section>\n    <h2>${w.bring}</h2>\n    <ul class="plain">${lines(page.bring).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>\n  </section>` : ""}
${page.safety.trim() ? `  <section><div class="note"><strong>${w.safety}</strong> ${richText(page.safety)}</div></section>` : ""}
${packSection(pack, w, page.lang, { players: true })}

  <div class="org">${CONTOURS}
    <div style="position:relative">
      <h2>${withOrganisers ? w.forOrganisers : w.links}</h2>
      ${withOrganisers ? `<p>${page.orgText.trim() ? esc(page.orgText.trim()) : esc(organisersText(event, page, w))}</p>` : ""}
    </div>
    <div class="btns" style="position:relative">
      ${withOrganisers ? `<a class="btn primary" href="${esc(organiserFile)}">${w.organisersButton}</a>` : ""}
${links.map(([label, url]) => `      <a class="btn ghost" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(label || url)}</a>`).join("\n")}
      <a class="btn ghost" href="${esc(root)}studio.html">${w.ownGame}</a>
    </div>
  </div>
</main>

<footer><div class="wrap">Outdoor Escape · ${esc(title)}${updatedLine(event, w)}</div></footer>
</body>
</html>
`;
}

/**
 * The organisers' page, before sealing: every station with its answer, code
 * and hints, the preparations and the timeline.
 * nameOf(type) gives a challenge's name in the page's language.
 */
// What opens a station, for the organisers: its code, or for a GPS station its place.
export function codeOf(st) {
  const place = placeOf(st);
  if (!place) return st.code || "";
  const where = `📍 ${place.lat.toFixed(6)}, ${place.lon.toFixed(6)} (≤ ${place.r} m)`;
  return st.code?.trim() ? `${where} · 🔑 ${st.code.trim()}` : where;
}

/** What the organisers' page holds, said on the public page's call-out. */
function organisersText(event, page, w) {
  const st = event.stations;
  const has = {
    answers: true,
    hints: st.some((x) => String(x.hints || "").trim()),
    places: st.some((x) => String(x.cardPlaces || "").trim()),
    keys: st.some((x) => lockTypeOfStation(x) === "key"),
    cards: st.some((x) => x.type),
    tester: st.some((x) => testCode(x)),
    locks: locksNeeded(event).locks.length > 0,
    shopping: shoppingList(event).length > 0,
    prep: lines(page.prep).length > 0,
    timeline: lines(page.timeline).length > 0,
  };
  const list = Object.keys(w.orgItems).filter((k) => has[k]).map((k) => w.orgItems[k]);
  return w.orgHas(w.and(list));
}

/** The code as the organisers' code tester compares it. */
const testCode = (st) => {
  const lock = lockTypeOfStation(st);
  return ["digits", "letters", "directions", "keypad"].includes(lock) && st.code?.trim() ? symbols(st.code, lock).join("").toUpperCase() : "";
};

/**
 * The physical locks the game needs: one entry per locked station, and how
 * many of each kind (a 4-digit lock is not a 3-digit one).
 */
export function locksNeeded(event) {
  const locks = event.stations
    .map((st, i) => {
      const type = lockTypeOfStation(st);
      if (!PHYSICAL.has(type)) return null;
      const size = type === "key" || type === "directions" ? 0 : parseInt(st.lockDigits, 10) || symbols(st.code || "", type).length;
      const keyFrom = type === "key" ? event.stations.findIndex((x) => x.id === st.keyAt) : -1;
      return { n: i + 1, station: st, type, size, code: codeOf(st), keyFrom, reuse: -1 };
    })
    .filter(Boolean);
  // A lock taken off an earlier station's box and reset: no new lock to buy.
  for (const l of locks) {
    if (!l.station.lockFrom) continue;
    const from = locks.find((x) => x.station.id === l.station.lockFrom && x.n < l.n && x.type === l.type);
    if (from) {
      l.reuse = from.n - 1;
      l.size = from.size;
    }
  }
  const kinds = [];
  for (const l of locks) {
    if (l.reuse >= 0) continue;
    const k = kinds.find((x) => x.type === l.type && x.size === l.size);
    if (k) k.count++;
    else kinds.push({ type: l.type, size: l.size, count: 1 });
  }
  return { locks, kinds };
}

// settingsOf(station): its tool's settings, for the details of the shopping list.
export function buildOrganiserPage(
  event,
  { nameOf = () => "", publicFile = fileNames(event).publicFile, pack = null, root = "../", settingsOf = () => ({}), playBase = "https://outdoorescape.github.io/play.html" } = {},
) {
  const page = { ...pageDefaults(), ...event.page };
  const w = WORDS[page.lang] || WORDS.en;
  const gameTitle = page.title || event.name;
  const title = `${gameTitle} – ${w.orgTitle}`;
  const prep = lines(page.prep);
  const needed = locksNeeded(event);
  const tests = summarize(event.playtests, event.stations.length);
  const shopping = shoppingList(event, settingsOf);
  const checks = needed.locks.length + shopping.length + prep.length;
  const timeline = lines(page.timeline).map((l) => parts(l, 2));
  const links = lines(page.links).map((l) => parts(l, 2)).filter(([, u]) => safeUrl(u));
  const hasPack = !!(pack?.css && (pack.stations || []).flat().length);
  const sections = [
    ["codes", w.summary],
    ["stations", w.stations],
    tests.count ? ["playtests", w.ptHead.replace(/^\S+\s/, "")] : null,
    hasPack ? ["cards", w.cards] : null,
    checks || timeline.length || page.safety.trim() ? ["prep", w.prepAll] : null,
  ].filter(Boolean);
  const num = (id) => sections.findIndex((s) => s[0] === id) + 1;
  const css = `
  .hero.org-hero { padding: 40px 0 34px; }
  .hero.org-hero h1 { font-size: clamp(28px, 5vw, 42px); }
  .warn { display: inline-block; background: color-mix(in srgb, var(--accent-highlight) 22%, transparent); color: var(--accent-highlight); border-radius: 99px; padding: 4px 14px; font-weight: 800; font-size: 13px; margin: 0 0 12px; }
  nav.secs { position: sticky; top: 58px; z-index: 4; background: color-mix(in srgb, var(--bg-canvas) 94%, transparent); backdrop-filter: blur(6px); border-bottom: 1px solid var(--line); }
  nav.secs .wrap { display: flex; gap: 6px 18px; flex-wrap: wrap; align-items: center; padding-block: 10px; font-size: 14px; font-weight: 600; }
  nav.secs a { text-decoration: none; color: var(--ink-muted); }
  nav.secs a:hover { color: var(--accent-primary); }
  nav.secs .spacer { flex: 1; }
  section { scroll-margin-top: 120px; }
  h2 .n { color: var(--accent-primary); }
  table.codes { width: 100%; border-collapse: separate; border-spacing: 0; background: var(--bg-card); border: 1px solid var(--line); border-radius: 18px; overflow: hidden; box-shadow: var(--shadow); }
  table.codes th, table.codes td { border-bottom: 1px solid var(--line); padding: 10px 12px; text-align: start; vertical-align: top; }
  table.codes tr:last-child td { border-bottom: 0; }
  table.codes th { background: var(--bg-surface); font-size: 13px; }
  .code { font: 700 19px/1.2 ui-monospace, "Cascadia Mono", Menlo, monospace; color: var(--accent-primary); direction: ltr; unicode-bidi: isolate; letter-spacing: 0.08em; }
  .spoiler { cursor: pointer; border-radius: 6px; transition: filter 0.15s; }
  body:not(.show) .spoiler:not(.seen) { filter: blur(6px); user-select: none; }
  .st { background: var(--bg-card); border: 1px solid var(--line); border-radius: 18px; padding: 18px 20px; margin-bottom: 16px; break-inside: avoid; box-shadow: var(--shadow); }
  .st-head { display: flex; gap: 14px; align-items: flex-start; margin-bottom: 12px; }
  .st h3 { margin: 0 0 4px; font-size: 20px; }
  .st dl { display: grid; grid-template-columns: max-content 1fr; gap: 8px 16px; margin: 0; }
  .st dt { font-weight: 700; color: var(--ink-muted); }
  .st dd { margin: 0; }
  .st dd p { margin: 0 0 6px; }
  .places { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
  .places li { display: inline-flex; gap: 8px; align-items: baseline; }
  .pill { display: inline-block; padding: 1px 10px; border-radius: 99px; font-size: 12.5px; font-weight: 700; background: color-mix(in srgb, var(--accent-primary) 12%, var(--bg-card)); color: var(--accent-primary); border: 1px solid color-mix(in srgb, var(--accent-primary) 30%, var(--bg-card)); }
  .tester { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .tester input { font: 700 16px ui-monospace, Menlo, monospace; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line); width: 10em; direction: ltr; background: var(--bg-field); color: var(--ink-primary); }
  .tester output { font-weight: 700; }
  .tester output.ok { color: #1e7e52; }
  .tester output.no { color: #b3261e; }
  .rqr { display: inline-block; background: #fff; padding: 6px; border-radius: 10px; margin: 6px 0; }
  .rqr svg { display: block; width: 150px; height: 150px; }
  details.hint { margin: 0 0 6px; }
  details.hint summary { cursor: pointer; color: var(--accent-secondary); font-weight: 700; }
  .cards-st { margin-bottom: 26px; }
  .cards-st h3 { font-size: 17px; margin: 0 0 10px; }
  .thumbs { display: flex; flex-wrap: wrap; gap: 14px; }
  .thumb { display: flex; flex-direction: column; gap: 6px; align-items: center; font-size: 12.5px; color: var(--ink-muted); }
  .thumb .frame { background: #fff; border-radius: 10px; box-shadow: var(--shadow); overflow: hidden; border: 1px solid var(--line); position: relative; }
  .thumb.key .frame { outline: 3px solid color-mix(in srgb, var(--accent-highlight) 60%, transparent); }
  .thumb iframe { border: 0; transform-origin: 0 0; position: absolute; top: 0; left: 0; pointer-events: none; }
  ul.check { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
  ul.check li { display: flex; gap: 10px; align-items: baseline; padding: 10px 14px; background: var(--bg-card); border: 1px solid var(--line); border-radius: 12px; }
  ul.check input { accent-color: var(--accent-primary); width: 18px; height: 18px; }
  ul.check label { display: flex; gap: 10px; align-items: baseline; cursor: pointer; }
  ul.check li:has(input:checked) span { text-decoration: line-through; color: var(--ink-muted); }
  .check-bar { display: flex; align-items: center; gap: 12px; margin: 0 0 10px; }
  #check-count { font-weight: 800; color: var(--accent-primary); }
  tr.slow td { background: color-mix(in srgb, var(--accent-highlight) 16%, transparent); }
  .slow-tag { font-size: 12px; color: var(--accent-highlight); }
  .too-slow { font-size: 13px; color: var(--ink-muted); margin-top: 2px; }
  .lock-kinds { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .lock-kind { background: var(--bg-card); border: 1px solid var(--line); border-radius: 99px; padding: 3px 12px; font-weight: 700; font-size: 14px; }
  ul.check.locks li { flex-wrap: wrap; justify-content: space-between; }
  ul.check.locks .set { white-space: nowrap; font-size: 14px; color: var(--ink-muted); }
  ol.timeline { padding-inline-start: 22px; margin: 0; }
  ol.timeline b { color: var(--accent-primary); }
  @media (max-width: 600px) {
    nav.secs { position: static; }
    .st { padding: 14px; }
    .st dl { grid-template-columns: 1fr; gap: 2px; }
    .st dd { margin-bottom: 8px; }
  }
  @media print {
    header.top, nav.secs, .no-print { display: none; }
    body { background: #fff; background-image: none; }
    .spoiler { filter: none !important; }
    details.hint { display: block; }
    details.hint > * { display: block; }
    section { padding-top: 18px; }
  }`;
  const stationNames = event.stations.map((st, i) => `${w.station(i + 1)}: ${st.title || nameOf(st.type)}`);
  const spoil = (html) => `<span class="spoiler" title="${esc(w.tapToShow)}">${html}</span>`;
  return `${head(page, title, { root, extraCss: css })}
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="${esc(publicFile)}">${page.lang === "he" ? "→" : "←"} ${esc(gameTitle)}</a><span class="spacer"></span>
  <button class="btn ghost small no-print" onclick="print()">🖨 ${w.print}</button>
</div></header>
<nav class="secs no-print"><div class="wrap">
${sections.map(([id, label], i) => `  <a href="#${id}">${i + 1}. ${esc(label)}</a>`).join("\n")}
  <span class="spacer"></span>
  <button class="btn ghost small" id="show-all" data-show="${esc(w.showAll)}" data-hide="${esc(w.hideAll)}">${w.showAll}</button>
</div></nav>

<div class="hero org-hero">${CONTOURS}<div class="wrap">
  <span class="warn">🔐 ${w.orgWarning}</span>
  <h1>${esc(title)}</h1>
  <p class="lead" style="margin:0">${w.orgLead}</p>
</div></div>

<main class="wrap">
  <section id="codes">
    <h2><span class="n">${num("codes")}.</span> ${w.summary}</h2>
    <p class="sub">${w.summarySub}</p>
    <table class="codes">
      <tr><th>#</th><th>${w.station("").trim()}</th><th>${w.answer}</th><th>${w.code}</th><th>${w.opens}</th></tr>
${event.stations
  .map(
    (st, i) =>
      `      <tr><td>${i + 1}</td><td>${esc(st.title || nameOf(st.type))}</td><td>${st.answer ? spoil(esc(st.answer)) : ""}</td><td>${codeOf(st) ? spoil(`<span class="code">${esc(codeOf(st))}</span>`) : ""}${releaseOf(st) ? ` ${spoil(`<span class="code">🔓 ${esc(releaseOf(st))}</span>`)}` : ""}</td><td>${esc(st.opens)}</td></tr>`,
  )
  .join("\n")}
    </table>
  </section>

  <section id="stations">
    <h2><span class="n">${num("stations")}.</span> ${w.stations}</h2>
    <p class="sub">${w.stationsOrgSub}</p>
${event.stations
  .map((st, i) => {
    const hints = lines(st.hints);
    const lock = lockTypeOfStation(st);
    const places = lines(st.cardPlaces);
    const holder = lock === "key" ? keyHolder(event.stations, st) : -1;
    const keys = keysIn(event.stations, st);
    const morse = morseOf(st, settingsOf, page.lang || "he");
    const tested = testCode(st);
    // A station the organisers open: its code, and the QR code that carries it.
    const rc = releaseOf(st);
    const qr = rc && event.play?.id ? qrPath(releaseLink(playBase, event.play.id, i, rc)) : null;
    const release = rc
      ? { code: rc, qr: qr ? `<svg viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="${qr.size}" height="${qr.size}" fill="#fff"/><path d="${qr.path}" fill="#000"/></svg>` : "" }
      : null;
    return `    <div class="st">
      <div class="st-head"><div class="lock"><span>${esc(st.icon || "🔒")}</span>${i + 1}</div><div>
        <h3>${esc(st.title || nameOf(st.type))}</h3>
        <p class="tags" style="margin:0">${nameOf(st.type) ? `<span class="tag">${esc(nameOf(st.type))}</span>` : ""}${w.locks[lock] ? `<span class="tag lockt">${esc(w.locks[lock])}</span>` : ""}${st.location ? `<span class="pill">📍 ${esc(st.location)}</span>` : ""}</p>
      </div></div>
      <dl>
        ${st.teaser ? `<dt>${w.challenge}</dt><dd>${esc(st.teaser)}</dd>` : ""}
        ${places.length ? `<dt>${w.places}</dt><dd><ul class="places">${places.map((p, k) => `<li>${places.length > 1 ? `<span class="pill">${w.pageN(k + 1)}</span>` : ""}<span>${esc(p)}</span></li>`).join("")}</ul></dd>` : ""}
        ${st.answer ? `<dt>${w.answer}</dt><dd>${spoil(esc(st.answer))}</dd>` : ""}
        ${codeOf(st) ? `<dt>${w.code}</dt><dd>${spoil(`<span class="code">${esc(codeOf(st))}</span>`)}</dd>` : ""}
        ${release ? `<dt>🔓 ${w.release}</dt><dd>${spoil(`<span class="code">${esc(release.code)}</span>`)}${release.qr ? `<br />${spoil(`<span class="rqr">${release.qr}</span>`)}` : ""}<p class="sub" style="margin:4px 0 0">${esc(st.nfc ? w.releaseNfc : w.releaseHow)}</p>${st.nfc && st.nfcTags?.length ? `<p class="sub" style="margin:4px 0 0">📶 ${esc(w.releaseTags)}: ${st.nfcTags.map((tg) => esc(tg.label || "?")).join(" · ")}</p>` : ""}</dd>` : ""}
        ${tested ? `<dt>${w.tryCode}</dt><dd><form class="tester" data-code="${esc(tested)}" data-lock="${esc(lock)}"><input aria-label="${esc(w.tryCode)}" autocomplete="off" /><button class="btn ghost small">${w.tryButton}</button><output data-ok="${esc(w.opened)}" data-no="${esc(w.notThis)}"></output></form></dd>` : ""}
        ${holder >= 0 ? `<dt>🔑</dt><dd>${esc(w.keyAt(stationNames[holder]))}</dd>` : ""}
        ${st.opens ? `<dt>${w.opens}</dt><dd>${esc(st.opens)}</dd>` : ""}
        ${keys.length ? `<dt>🔑</dt><dd>${esc(w.keysHere(keys.join(", ")))}</dd>` : ""}
        ${hints.length ? `<dt>${w.hints}</dt><dd>${hints.map((h, j) => `<details class="hint"><summary>${w.hint(j + 1)}</summary><p>${esc(h)}</p></details>`).join("")}</dd>` : ""}
        ${st.gmNotes ? `<dt>${w.gmNotes}</dt><dd>${richText(st.gmNotes)}</dd>` : ""}
        ${morse ? `<dt>${w.morse}</dt><dd><button type="button" class="btn ghost small morse-flash" data-morse="${esc(JSON.stringify(morse))}" data-words="${esc(JSON.stringify(w.morseWords))}">${w.morseButton}</button><p class="sub" style="margin:6px 0 0">${esc(w.morseHint)}</p></dd>` : ""}
      </dl>
    </div>`;
  })
  .join("\n")}
  </section>

${tests.count ? `  <section id="playtests">
    <h2><span class="n">${num("playtests")}.</span> ${w.ptHead}</h2>
    <p class="sub">${esc(w.ptSub(tests.count))}</p>
    <table class="codes">
      <tr><th>#</th><th>${w.station("").trim()}</th><th>${w.ptTime}</th><th>${w.ptHints}</th><th>${w.ptWrong}</th></tr>
${tests.stations
  .map(
    (x, i) =>
      `      <tr${i === tests.slowest ? ' class="slow"' : ""}><td>${i + 1}</td><td>${esc(event.stations[i]?.title || nameOf(event.stations[i]?.type))}${i === tests.slowest ? ` <b class="slow-tag">${w.ptSlowest}</b>` : ""}${tests.tooSlow.includes(i) ? `<div class="too-slow">${w.ptTooSlow}</div>` : ""}</td><td>${clock(x.time)}</td><td>${x.hints || ""}</td><td>${x.wrong || ""}</td></tr>`,
  )
  .join("\n")}
${tests.total != null ? `      <tr><td></td><td><b>${w.ptTotal}</b></td><td><b>${clock(tests.total)}</b></td><td></td><td></td></tr>` : ""}
    </table>
  </section>` : ""}

${hasPack ? `  <section id="cards">
    <h2><span class="n">${num("cards")}.</span> ${w.cards}</h2>
${packSection(pack, w, page.lang, { inline: true, names: stationNames })}
  </section>` : ""}

${
  sections.some((s) => s[0] === "prep")
    ? `  <section id="prep">
    <h2><span class="n">${num("prep")}.</span> ${w.prepAll}</h2>
${checks ? `    <p class="check-bar"><output id="check-count" data-word="${esc(w.checkDone)}">0 / ${checks} ${esc(w.checkDone)}</output> <button type="button" id="check-reset" class="btn ghost small">${esc(w.checkReset)}</button></p>` : ""}
${needed.locks.length ? `    <h3>${w.locksHead}</h3>
    <p class="lock-kinds"><b>${w.locksBuy}</b> ${needed.kinds.map((k) => `<span class="lock-kind">${k.count} × ${esc(w.lockKind(k.type, k.size))}</span>`).join(" ")}</p>
    <ul class="check locks">${needed.locks
      .map(
        (l) =>
          `<li><label><input type="checkbox" /> <span><b>${esc(w.lockKind(l.type, l.size))}</b> · ${esc(stationNames[l.n - 1])}${l.station.opens ? ` · ${esc(w.lockCloses(l.station.opens))}` : ""}${l.keyFrom >= 0 ? ` · ${esc(w.lockKey(stationNames[l.keyFrom]))}` : ""}${l.reuse >= 0 ? ` · ${esc(w.lockReuse(stationNames[l.reuse]))}` : ""}</span></label>${l.code ? `<span class="set">${w.lockSet}${spoil(`<span class="code">${esc(l.code)}</span>`)}</span>` : ""}</li>`,
      )
      .join("")}</ul>` : ""}
${shopping.length ? `    <h3>${w.shopHead}</h3>\n    <ul class="check">${shopping.map((x) => `<li><label><input type="checkbox" /> <span>${esc(shoppingText(x, page.lang))}</span></label></li>`).join("")}</ul>` : ""}
${prep.length ? `    <h3>${w.prep}</h3>\n    <ul class="check">${prep.map((p) => `<li><label><input type="checkbox" /> <span>${esc(p)}</span></label></li>`).join("")}</ul>` : ""}
${timeline.length ? `    <h3>${w.timeline}</h3>\n    <ol class="timeline">${timeline.map(([a, b]) => `<li>${b ? `<b>${esc(a)}</b> · ${esc(b)}` : esc(a)}</li>`).join("")}</ol>` : ""}
${page.safety.trim() ? `    <div class="note" style="margin-top:18px"><strong>${w.safety}</strong> ${richText(page.safety)}</div>` : ""}
  </section>`
    : ""
}
${page.notes.trim() ? `  <section>\n    <h2>${w.notes}</h2>\n    ${richText(page.notes)}\n  </section>` : ""}
${links.length ? `  <section>\n    <h2>${w.links}</h2>\n    <ul class="plain">${links.map(([label, url]) => `<li><a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(label || url)}</a></li>`).join("")}</ul>\n  </section>` : ""}
</main>

<footer><div class="wrap"><a href="${esc(publicFile)}">${w.publicPage}</a> · Outdoor Escape${updatedLine(event, w)}</div></footer>
<script>${ORG_SCRIPT}</script>
</body>
</html>
`;
}

// The organisers' page: answers hidden until tapped (or all at once), and a
// code tester for each lock, as on the Timna page.
const ORG_SCRIPT = `(function () {
  document.querySelectorAll(".spoiler").forEach(function (s) {
    s.addEventListener("click", function () { s.classList.toggle("seen"); });
  });
  var all = document.getElementById("show-all");
  if (all) all.addEventListener("click", function () {
    var on = document.body.classList.toggle("show");
    all.textContent = on ? all.dataset.hide : all.dataset.show;
  });
  // The checklist: ticks kept on this phone or computer, and how many are done.
  var boxes = document.querySelectorAll("ul.check input[type=checkbox]");
  var count = document.getElementById("check-count");
  var KEY = "oe-check:" + location.pathname;
  function tally() {
    var done = 0;
    boxes.forEach(function (b) { if (b.checked) done++; });
    if (count) count.textContent = done + " / " + boxes.length + " " + count.dataset.word;
    try { localStorage.setItem(KEY, JSON.stringify(Array.prototype.map.call(boxes, function (b) { return b.checked; }))); } catch (e) {}
  }
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "[]");
    boxes.forEach(function (b, i) { b.checked = !!saved[i]; });
  } catch (e) {}
  boxes.forEach(function (b) { b.addEventListener("change", tally); });
  var reset = document.getElementById("check-reset");
  if (reset) reset.addEventListener("click", function () { boxes.forEach(function (b) { b.checked = false; }); tally(); });
  if (boxes.length) tally();
  var ARROWS = { U: "↑", R: "→", D: "↓", L: "←", "^": "↑", ">": "→", V: "↓", "<": "←" };
  document.querySelectorAll("form.tester").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = f.querySelector("input").value.toUpperCase().replace(/[\\s,·\\-]+/g, "");
      if (f.dataset.lock === "directions") v = v.replace(/[URDL^>V<]/g, function (c) { return ARROWS[c]; });
      var out = f.querySelector("output");
      var ok = v === f.dataset.code;
      out.className = ok ? "ok" : "no";
      out.textContent = ok ? out.dataset.ok : out.dataset.no;
    });
  });
  // A Morse station: the phone flashes its signals (see play/morse.js).
  var flash = document.querySelectorAll(".morse-flash");
  if (flash.length) {
    var mf = (${morseFlasher.toString()})();
    flash.forEach(function (b) {
      b.addEventListener("click", function () { mf.start(JSON.parse(b.dataset.morse), JSON.parse(b.dataset.words), document.documentElement.dir || "rtl"); });
    });
  }
})();`;

/** Both files, the organisers' page sealed with the event's passphrase. */
export async function buildGameFiles(event, { nameOf, settingsOf: settings } = {}) {
  const page = { ...pageDefaults(), ...event.page };
  const names = fileNames(event);
  const w = WORDS[page.lang] || WORDS.en;
  const withOrganisers = !!page.passphrase.trim();
  const files = [{ name: names.publicFile, html: buildPublicPage(event, { ...names, withOrganisers }) }];
  if (withOrganisers) {
    const plain = buildOrganiserPage(event, { nameOf, ...names, settingsOf: settings });
    const sealedTitle = `${page.title || event.name} – ${w.orgTitle}`;
    files.push({ name: names.organiserFile, html: await sealedPage(plain, page.passphrase.trim(), sealedTitle) });
  }
  return files;
}

/** What's missing or risky before the pages are made. */
export function pageProblems(event) {
  const page = { ...pageDefaults(), ...event.page };
  const list = [];
  if (!page.passphrase.trim()) list.push({ level: "warning", code: "gp-no-pass" });
  else if (page.passphrase.trim().length < 6) list.push({ level: "warning", code: "gp-short-pass" });
  // A station opened with a key needs no answer or code.
  const missing = event.stations.map((st, i) => (codeOf(st) || st.answer || lockTypeOfStation(st) === "key" ? 0 : i + 1)).filter(Boolean);
  if (missing.length) list.push({ level: "warning", code: "gp-no-answers", list: missing.join(", ") });
  // An answer or code that shows on the public page would give it away.
  // Only what the page shows: the stations when it lists them, without the
  // places it leaves out for giving an answer away.
  const shown = page.showStations ? event.stations.flatMap((s) => [s.title, s.teaser, publicLocation(event, s)]) : [];
  const pub = [page.title, page.lead, page.badge, page.howSub, page.orgText, page.facts, page.cards, page.bring, page.safety, ...shown].join("\n").toLowerCase();
  const leaks = event.stations.flatMap((st, i) => (secretTexts(st).some((x) => pub.includes(x)) ? [i + 1] : []));
  if (leaks.length) list.push({ level: "warning", code: "gp-leak", list: [...new Set(leaks)].join(", ") });
  return list;
}

/**
 * The organisers' print pack: every station's captured pages, puzzles and
 * answer keys, printed through a hidden frame exactly as the studio prints them.
 * pack = { css, stations: [[{ html, w, h, role }]] }.
 */
function packSection(pack, w, lang, { players = false, inline = false, names = [] } = {}) {
  // The public page prints the players' pages only: no answer keys ever go there.
  const stations = (pack?.stations || []).map((st) => (players ? st.filter((s) => (s.role || "puzzle") === "puzzle") : st));
  const all = stations.flat();
  if (!pack?.css || !all.length) return "";
  const n = (role) => all.filter((s) => (s.role || "puzzle") === role).length;
  // The game's own sheets (the game day's sheet, the box labels): organisers only.
  const extras = players ? [] : [["day", w.packDay], ["labels", w.packLabels]].filter(([id]) => pack.extras?.[id]?.length).map(([id, label]) => ({ id, label, sheets: pack.extras[id] }));
  const data = { css: pack.css, dir: lang === "he" ? "rtl" : "ltr", stations, extras, names: inline ? names : [], labels: { puzzle: w.puzzlePage, key: w.keyPage } };
  const extraButtons = extras.map((x) => `<button class="btn ghost" data-pack="${x.id}">${x.label}</button>`).join("\n      ");
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const keys = n("key");
  const style = `<style>.pack .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.pack .meta{color:var(--text-secondary);font-size:14px}@media print{section.pack{display:none}}</style>`;
  if (players)
    return `  <section class="pack">${style}
    <h2>${w.pack}</h2>
    <p>${w.packPlayersText}</p>
    <p class="meta">${w.packPages(all.length)}</p>
    <div class="row"><button class="btn primary" data-pack="puzzle">${w.packPrintPlayers}</button></div>
    <script type="application/json" id="pack-data">${json}</script>
    <script>${PACK_SCRIPT}</script>
  </section>`;
  if (inline)
    return `    <p class="sub">${w.cardsSub}</p>
    <p class="meta">${w.packCount(n("puzzle"), keys)}</p>
    <div class="btns no-print" style="margin-bottom:22px">
      <button class="btn primary" data-pack="all">${w.packAll}</button>
      ${keys ? `<button class="btn ghost" data-pack="puzzle">${w.packPuzzles}</button>
      <button class="btn ghost" data-pack="key">${w.packKeys}</button>` : ""}
      ${extraButtons}
    </div>
    <div id="pack-thumbs"></div>
    <script type="application/json" id="pack-data">${json}</script>
    <script>${PACK_SCRIPT}</script>`;
  return `  <section class="pack">${style}
    <h2>${w.pack}</h2>
    <p>${w.packText}</p>
    <p class="meta">${w.packCount(n("puzzle"), keys)}</p>
    <div class="row">
      <button class="btn primary" data-pack="all">${w.packAll}</button>
      ${keys ? `<button class="btn ghost" data-pack="puzzle">${w.packPuzzles}</button>
      <button class="btn ghost" data-pack="key">${w.packKeys}</button>` : ""}
      ${extraButtons}
    </div>
    <script type="application/json" id="pack-data">${json}</script>
    <script>${PACK_SCRIPT}</script>
  </section>`;
}

const PACK_SCRIPT = `(function () {
  var data = JSON.parse(document.getElementById("pack-data").textContent);
  var extras = data.extras || [];
  function extra(id) { return extras.filter(function (x) { return x.id === id; })[0]; }
  // Printing: on A4 paper, small cards sharing pages (see print/imposeCore.js).
  var imp = (${imposer.toString()})();
  function doc(role) {
    var list = [];
    // Everything: the game day's sheet first, the stations, then the labels.
    var only = extra(role);
    var day = extra("day"), labels = extra("labels");
    var groups = only ? [only.sheets] : (role === "all" ? [day ? day.sheets : []].concat(data.stations, [labels ? labels.sheets : []]) : data.stations);
    if (only) role = "all";
    groups.forEach(function (st) {
      st.forEach(function (s) {
        if (role !== "all" && (s.role || "puzzle") !== role) return;
        list.push(s);
      });
    });
    var out = imp.imposedBody(list, data.dir === "rtl");
    var css = String(data.css).replace(/<\\/style/gi, "<\\\\/style");
    return '<!DOCTYPE html><html dir="' + data.dir + '"><head><meta charset="utf-8"><style>' + css + "</style><style>" + out.css +
      "html,body{margin:0;background:#fff}</style></head><body>" + out.html + "</body></html>";
  }
  // The cards themselves, small, station by station (the organisers' page).
  var thumbs = document.getElementById("pack-thumbs");
  var shown = data.stations.map(function (st, i) { return { sheets: st, name: data.names[i] || String(i + 1) }; })
    .concat(extras.map(function (x) { return { sheets: x.sheets, name: x.label, extra: true }; }));
  if (thumbs) shown.forEach(function (g) {
    var st = g.sheets;
    if (!st.length) return;
    var box = document.createElement("div");
    box.className = "cards-st";
    var h = document.createElement("h3");
    h.textContent = g.name;
    box.append(h);
    var row = document.createElement("div");
    row.className = "thumbs";
    st.forEach(function (s) {
      // The game's own sheets are neither a puzzle nor an answer key: no frame, no caption.
      var role = g.extra ? "extra" : s.role || "puzzle";
      var k = 200 / s.w;
      var t = document.createElement("div");
      t.className = "thumb " + role;
      var fr = document.createElement("div");
      fr.className = "frame";
      fr.style.width = Math.round(s.w * k) + "px";
      fr.style.height = Math.round(s.h * k) + "px";
      var f = document.createElement("iframe");
      f.setAttribute("loading", "lazy");
      f.setAttribute("tabindex", "-1");
      f.setAttribute("aria-hidden", "true");
      f.width = s.w;
      f.height = s.h;
      f.style.transform = "scale(" + k + ")";
      f.srcdoc = '<!DOCTYPE html><html dir="' + data.dir + '"><head><meta charset="utf-8"><style>' + String(data.css) + "</style><style>html,body{margin:0;background:#fff;overflow:hidden}.sheet{box-shadow:none;margin:0}</style></head><body>" + s.html + "</body></html>";
      fr.append(f);
      var cap = document.createElement("span");
      cap.textContent = data.labels[role] || "";
      t.append(fr, cap);
      row.append(t);
    });
    box.append(row);
    thumbs.append(box);
  });
  document.querySelectorAll("[data-pack]").forEach(function (b) {
    b.addEventListener("click", function () {
      var old = document.getElementById("pack-frame");
      if (old) old.remove();
      var f = document.createElement("iframe");
      f.id = "pack-frame";
      f.setAttribute("aria-hidden", "true");
      // A page-sized frame, out of sight: a browser lays out what it prints
      // from a frame at the frame's own size, and a 0×0 one printed tiny.
      f.style.cssText = "position:fixed;left:-400mm;top:0;width:210mm;height:297mm;border:0;opacity:0;pointer-events:none";
      f.onload = function () { setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); }, 300); };
      f.srcdoc = doc(b.dataset.pack);
      document.body.append(f);
    });
  });
})();`;
