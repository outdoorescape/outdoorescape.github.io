// A quick game: a chain of puzzles through the organiser's own hiding places.
// The players get the first puzzle in hand; each puzzle's answer is the place
// where the next one waits. The last one gives the code of the locked box, or
// (with no lock) the place of the treasure itself.
//
// quickPlan() only builds a template-shaped plan; createFromPlan() in
// events.js turns it into an event.
import { planSymbols } from "../tools/symbols/symbols.js";
import { planWordSearch } from "../tools/wordsearch/wordsearch.js";
import { planLetterMaze } from "../tools/lettermaze/maze.js";
import { planCiphers } from "../tools/classic-ciphers/ciphers.js";
import { planPictureSums } from "../tools/picturesums/picturesums.js";
import { planCount } from "../tools/count/count.js";
import { planMatchsticks } from "../tools/matchstick/matchstick.js";
import { planPentomino } from "../tools/pentomino/pentomino.js";
import { planBulls } from "../tools/bulls/bulls.js";
import { pictureById, pictureFor } from "../tools/pictures/pictures.js";
import { storyById, storyText } from "./stories.js";

export const WHERES = ["home", "garden", "park"];
export const AGES = ["5-7", "7-10", "10-13", "13+"];
export const LOCKS = ["none", "3", "4"];
export const MIN_STATIONS = 3;
export const MAX_STATIONS = 5;

/** Ideas for hiding places; none of them near heat, water or medicine. */
export const PLACES = {
  he: {
    home: ["מתחת לכרית בסלון", "בתוך המקרר", "בארון הנעליים", "מאחורי הווילון", "מתחת למיטה", "בסל הכביסה", "במגירת הגרביים", "מתחת לשטיח", "ליד העציץ", "בתוך קופסת הדגנים"],
    garden: ["מתחת לעציץ הגדול", "ליד השער", "בתיבת הדואר", "מתחת לספסל", "בתוך המשפך", "מאחורי העץ", "בארגז הצעצועים"],
    park: ["מתחת לספסל", "ליד המגלשה", "מאחורי העץ הגדול", "ליד ברזיית המים", "ליד הנדנדות", "מאחורי השלט"],
  },
  en: {
    home: ["Under the sofa cushion", "Inside the fridge", "In the shoe cupboard", "Behind the curtain", "Under the bed", "In the laundry basket", "In the sock drawer", "Under the rug", "By the plant pot", "In the cereal box"],
    garden: ["Under the big flower pot", "By the gate", "In the letterbox", "Under the bench", "In the watering can", "Behind the tree", "In the toy box"],
    park: ["Under the bench", "By the slide", "Behind the big tree", "By the water fountain", "By the swings", "Behind the sign"],
  },
  es: {
    home: ["Debajo del cojín del sofá", "Dentro de la nevera", "En el zapatero", "Detrás de la cortina", "Debajo de la cama", "En el cesto de la ropa sucia", "En el cajón de los calcetines", "Debajo de la alfombra", "Junto a la maceta", "En la caja de cereales"],
    garden: ["Debajo de la maceta grande", "Junto a la verja", "En el buzón", "Debajo del banco", "Dentro de la regadera", "Detrás del árbol", "En la caja de juguetes"],
    park: ["Debajo del banco", "Junto al tobogán", "Detrás del árbol grande", "Junto a la fuente", "Junto a los columpios", "Detrás del cartel"],
  },
};

// Words for the word search, by where the game is played.
const WORDS = {
  he: {
    home: "כרית\nספה\nמנורה\nשטיח\nכיסא\nשולחן\nחלון\nדלת\nמיטה",
    garden: "פרח\nעץ\nדשא\nציפור\nעלה\nשער\nגדר\nזרעים\nפרפר",
    park: "ספסל\nמגלשה\nנדנדה\nכדור\nעץ\nשביל\nחול\nציפור\nפרח",
  },
  en: {
    home: "PILLOW\nSOFA\nLAMP\nRUG\nCHAIR\nTABLE\nWINDOW\nDOOR\nBED",
    garden: "FLOWER\nTREE\nGRASS\nBIRD\nLEAF\nGATE\nFENCE\nSEEDS\nMOTH",
    park: "BENCH\nSLIDE\nSWING\nBALL\nTREE\nPATH\nSAND\nBIRD\nKITE",
  },
  es: {
    home: "CAMA\nMESA\nSILLA\nPUERTA\nVENTANA\nCORTINA\nESPEJO\nRELOJ\nTAZA",
    garden: "FLOR\nHIERBA\nHOJA\nVALLA\nSEMILLAS\nROSA\nTIERRA\nNIDO\nRAMA",
    park: "BANCO\nCOLUMPIO\nPELOTA\nARENA\nSENDERO\nFUENTE\nNIDO\nFLOR\nHOJA",
  },
};

// The puzzles that lead to a place, easiest first, for each age.
const MESSAGE_TOOLS = {
  "5-7": ["symbols", "letter-maze", "word-search", "symbols", "letter-maze"],
  "7-10": ["symbols", "word-search", "letter-maze", "codes", "symbols"],
  "10-13": ["symbols", "word-search", "codes", "letter-maze", "classic-ciphers"],
  "13+": ["classic-ciphers", "codes", "word-search", "letter-maze", "symbols"],
};
// The puzzle that gives the lock's code.
// 10–13: pentominoes to fit into a shape (cut from the page, or a wooden set).
const CODE_TOOL = { "5-7": "count", "7-10": "matchstick", "10-13": "pentomino", "13+": "bulls" };
const LEVEL = { "5-7": "easy", "7-10": "easy", "10-13": "medium", "13+": "hard" };
// The picture puzzles for children who can't read yet, taking turns.
const PICTURE_TOOLS = ["picture-diff", "shadows", "colour-reveal"];
// A photo jigsaw's pieces: rows × columns.
const PIECES = { "5-7": [3, 2], "7-10": [3, 3], "10-13": [4, 3], "13+": [4, 4] };
// Rough minutes a team spends on one puzzle, with the walk to the next place.
const MINUTES = { "5-7": 8, "7-10": 7, "10-13": 7, "13+": 6 };

const TEXT = {
  he: {
    "symbols": { icon: "🔣", title: "המכתב הסודי", teaser: "מכתב בסימנים מוזרים, ודף מפתח", hints: "כל סימן הוא אות אחת\nמצאו את הסימן בדף המפתח" },
    "letter-maze": { icon: "🌀", title: "המבוך", teaser: "מבוך שהדרך הנכונה בו מספרת לאן ללכת", hints: "רק האותיות שעל הדרך הנכונה נחשבות" },
    "word-search": { icon: "🔎", title: "התפזורת", teaser: "מילים מוסתרות, ומסר שנשאר", hints: "סמנו כל מילה שמצאתם\nקראו לפי הסדר את האותיות שנשארו" },
    "codes": { icon: "📡", title: "הודעה במורס", teaser: "נקודות וקווים, ולוח מורס", hints: "כל קבוצה של נקודות וקווים היא אות\nמצאו אותה בלוח" },
    "classic-ciphers": { icon: "🔐", title: "צופן אתב״ש", teaser: "מילים שהאותיות שלהן הוחלפו", hints: "א מתחלפת ב־ת, ב ב־ש, וכן הלאה\nכתבו את הא״ב פעמיים, פעם הפוך" },
    "count": { icon: "🔢", title: "סופרים ופותחים", teaser: "כמה יש מכל דבר? המספרים פותחים את התיבה", hints: "ספרו כל דבר וכתבו את המספר מתחת לציור שלו\nהמספרים לפי הסדר הם הקוד" },
    "picture-sums": { icon: "🍎", title: "תרגילי התמונות", teaser: "כל תמונה שווה מספר", hints: "התחילו מהשורה שיש בה רק תמונה אחת\nכל תשובה היא ספרה בקוד" },
    "matchstick": { icon: "🔥", title: "תרגילי הגפרורים", teaser: "תרגילים שגויים: משנים גפרור אחד ומתקנים", hints: "בכל תרגיל משנים גפרור אחד בלבד\nהתוצאה של כל תרגיל היא ספרה בקוד" },
    "pentomino": { icon: "▙", title: "צללית הפנטומינו", teaser: "ממלאים צורה בחלקים, והחלקים על הריבועים המסומנים נותנים את הקוד", hints: "מותר לסובב ולהפוך את החלקים\nכדאי להתחיל מהפינות הצרות של הצורה\nהספרה של החלק שעל ① היא הספרה הראשונה בקוד" },
    "bulls": { icon: "🐂", title: "בול פגיעה", teaser: "ניחושים ורמזים: איזה קוד פותח את התיבה?", hints: "בול: ספרה נכונה במקום הנכון\nפגיעה: ספרה נכונה במקום אחר" },
    "picture-diff": { icon: "🔍", title: "מה חסר?", teaser: "שתי תמונות: מה חסר בשנייה?", hints: "הסתכלו על כל דבר בתמונה הראשונה\nחפשו אותו בתמונה השנייה" },
    "colour-reveal": { icon: "🖍️", title: "צובעים ומגלים", teaser: "צובעים את המשבצות ומגלים ציור", hints: "צובעים רק את המשבצות עם עיגול\nהסתכלו על הציור מרחוק" },
    "jigsaw": { icon: "🧩", title: "פאזל תמונה", teaser: "מרכיבים את התמונה ומגלים את המקום", hints: "התחילו מהפינות\nאיפה בבית צילמו את התמונה?" },
    "shadows": { icon: "👤", title: "של מי הצל?", teaser: "צל שחור: של איזה ציור הוא?", hints: "הסתכלו על הצורה של הצל\nאיזה ציור הוא בדיוק בצורה הזו?" },
    "photo-clue": { icon: "🔎", title: "איפה זה?", teaser: "חלק קטן מתמונה: איפה צילמו אותו?", hints: "חפשו מסביב את הצבעים והצורות שבתמונה\nבקשו כרטיס רמז: הוא מראה יותר מהתמונה" },
    closeup: { question: "איפה זה?", caption: "מצאו את המקום שבתמונה. שם מחכה לכם הרמז הבא." },
    start: "ביד השחקנים בהתחלה",
    next: (p) => `החידה הבאה מחכה ${lower(p)}`,
    box: "התיבה הנעולה!",
    treasure: (p) => `האוצר מחכה ${lower(p)}!`,
    name: { home: "משחק מהיר בבית", garden: "משחק מהיר בחצר", park: "משחק מהיר בפארק" },
    intro: "מישהו החביא אוצר! פתרו את החידה, לכו למקום שהיא מגלה ומצאו שם את החידה הבאה.",
    finale: "מצאתם את האוצר! כל הכבוד! 🎉",
    lead: (n) => `${n} חידות מודפסות שמובילות ממקום למקום עד לאוצר.`,
    facts: (ages, min) => `גילאים: ${ages}\nזמן: כ־${min} דקות\nקבוצות של 2–5`,
    bring: (lock) => (lock === "none" ? "עפרונות\nאוצר קטן (ממתקים, מדבקות)" : `עפרונות\nקופסה עם מנעול מספרים של ${lock} ספרות\nאוצר קטן לתוך הקופסה`),
    cutPieces: "גזרו את חלקי פאזל התמונה לפני שמחביאים.",
    hintCards: "את כרטיסי הרמז של ״איפה זה?״ שומרים אצלכם, ונותנים לפי הסדר רק למי שנתקע.",
    prep: (lock) =>
      "הדפיסו את הדפים.\nהחביאו כל חידה במקום שהחידה שלפניה מגלה." +
      (lock === "none" ? "\nהחביאו את האוצר במקום שהחידה האחרונה מגלה." : "\nכוונו את המנעול לקוד שבדף המארגנים ושימו את הקופסה במקום גלוי."),
    safety: "לא מחביאים חידות בתנור, בכיריים, ליד שקעים או בארון התרופות.",
  },
  en: {
    "symbols": { icon: "🔣", title: "The secret letter", teaser: "A letter in strange signs, and a key page", hints: "Each sign is one letter\nFind the sign on the key page" },
    "letter-maze": { icon: "🌀", title: "The maze", teaser: "A maze whose right path says where to go", hints: "Only the letters on the right path count" },
    "word-search": { icon: "🔎", title: "The word search", teaser: "Hidden words, and a message left over", hints: "Cross out every word you find\nRead the letters that are left, in order" },
    "codes": { icon: "📡", title: "A Morse message", teaser: "Dots and dashes, and a Morse table", hints: "Each group of dots and dashes is a letter\nFind it in the table" },
    "classic-ciphers": { icon: "🔐", title: "The Atbash cipher", teaser: "Words whose letters were swapped", hints: "A swaps with Z, B with Y, and so on\nWrite the alphabet twice, once backwards" },
    "count": { icon: "🔢", title: "Count and open", teaser: "How many of each? The numbers open the box", hints: "Count each thing and write the number under its picture\nThe numbers in order are the code" },
    "picture-sums": { icon: "🍎", title: "Picture sums", teaser: "Each picture stands for a number", hints: "Start with the row that has only one picture\nEach answer is one digit of the code" },
    "matchstick": { icon: "🔥", title: "Matchstick sums", teaser: "Wrong sums: change one match to fix each", hints: "Change only one match in each sum\nEach sum's result is one digit of the code" },
    "pentomino": { icon: "▙", title: "The pentomino shape", teaser: "Fill a shape with the pieces: the ones on the marked squares give the code", hints: "You may turn the pieces and flip them over\nStart with the shape's narrow corners\nThe digit of the piece on ① is the code's first digit" },
    "bulls": { icon: "🐂", title: "Bulls and cows", teaser: "Guesses and clues: which code opens the box?", hints: "A bull: a right digit in the right place\nA cow: a right digit in another place" },
    "picture-diff": { icon: "🔍", title: "What's missing?", teaser: "Two pictures: what's missing from the second?", hints: "Look at each thing in the first picture\nFind it in the second picture" },
    "colour-reveal": { icon: "🖍️", title: "Colour and reveal", teaser: "Colour the squares to find a drawing", hints: "Colour only the squares with a circle\nLook at the drawing from far away" },
    "jigsaw": { icon: "🧩", title: "Photo jigsaw", teaser: "Put the photo together to find the place", hints: "Start with the corners\nWhere was the photo taken?" },
    "shadows": { icon: "👤", title: "Whose shadow?", teaser: "A black shadow: which drawing is it?", hints: "Look at the shadow's shape\nWhich drawing has exactly that shape?" },
    "photo-clue": { icon: "🔎", title: "Where is this?", teaser: "A small part of a photo: where was it taken?", hints: "Look around for the colours and shapes in the photo\nAsk for a hint card: it shows more of the photo" },
    closeup: { question: "Where is this?", caption: "Find the place in the picture. Your next clue is waiting there." },
    start: "Handed to the players at the start",
    next: (p) => `The next puzzle waits ${lower(p)}`,
    box: "The locked box!",
    treasure: (p) => `The treasure waits ${lower(p)}!`,
    name: { home: "A quick game at home", garden: "A quick game in the garden", park: "A quick game in the park" },
    intro: "Someone has hidden a treasure! Solve the puzzle, go to the place it names and find the next puzzle there.",
    finale: "You found the treasure! Well done! 🎉",
    lead: (n) => `${n} printed puzzles that lead from place to place to the treasure.`,
    facts: (ages, min) => `Ages: ${ages}\nTime: about ${min} minutes\nTeams of 2–5`,
    bring: (lock) => (lock === "none" ? "Pencils\nA small treasure (sweets, stickers)" : `Pencils\nA box with a ${lock}-digit number lock\nA small treasure for the box`),
    cutPieces: "Cut out the photo jigsaw's pieces before hiding them.",
    hintCards: "Keep the \"Where is this?\" hint cards with you, and give them in order only to a team that's stuck.",
    prep: (lock) =>
      "Print the pages.\nHide each puzzle where the puzzle before it leads." +
      (lock === "none" ? "\nHide the treasure where the last puzzle leads." : "\nSet the lock to the code on the organisers' page and put the box in plain sight."),
    safety: "No puzzles in the oven, on the hob, by sockets or in the medicine cupboard.",
  },
  es: {
    "symbols": { icon: "🔣", title: "La carta secreta", teaser: "Una carta con signos extraños y una hoja clave", hints: "Cada signo es una letra\nBuscad el signo en la hoja clave" },
    "letter-maze": { icon: "🌀", title: "El laberinto", teaser: "Un laberinto cuyo camino correcto dice adónde ir", hints: "Solo cuentan las letras del camino correcto" },
    "word-search": { icon: "🔎", title: "La sopa de letras", teaser: "Palabras escondidas y un mensaje que sobra", hints: "Tachad cada palabra que encontréis\nLeed en orden las letras que quedan" },
    "codes": { icon: "📡", title: "Un mensaje en morse", teaser: "Puntos y rayas, y una tabla de morse", hints: "Cada grupo de puntos y rayas es una letra\nBuscadla en la tabla" },
    "classic-ciphers": { icon: "🔐", title: "El cifrado Atbash", teaser: "Palabras con las letras cambiadas", hints: "La A se cambia por la Z, la B por la Y, y así sucesivamente\nEscribid el abecedario dos veces, una al revés" },
    "count": { icon: "🔢", title: "Contad y abrid", teaser: "¿Cuántos hay de cada uno? Los números abren la caja", hints: "Contad cada cosa y escribid el número debajo de su dibujo\nLos números en orden son el código" },
    "picture-sums": { icon: "🍎", title: "Sumas con dibujos", teaser: "Cada dibujo vale un número", hints: "Empezad por la fila que tiene un solo dibujo\nCada respuesta es un dígito del código" },
    "matchstick": { icon: "🔥", title: "Operaciones con cerillas", teaser: "Operaciones mal hechas: moved una cerilla para corregir cada una", hints: "Cambiad solo una cerilla en cada operación\nEl resultado de cada operación es un dígito del código" },
    "pentomino": { icon: "▙", title: "La silueta de pentominós", teaser: "Rellenad una forma con las piezas: las que cubren los cuadrados marcados dan el código", hints: "Podéis girar las piezas y darles la vuelta\nEmpezad por los rincones estrechos de la forma\nLa cifra de la pieza sobre ① es la primera cifra del código" },
    "bulls": { icon: "🐂", title: "Toros y vacas", teaser: "Intentos y pistas: ¿qué código abre la caja?", hints: "Toro: un dígito correcto en el lugar correcto\nVaca: un dígito correcto en otro lugar" },
    "picture-diff": { icon: "🔍", title: "¿Qué falta?", teaser: "Dos dibujos: ¿qué falta en el segundo?", hints: "Mirad cada cosa del primer dibujo\nBuscadla en el segundo dibujo" },
    "colour-reveal": { icon: "🖍️", title: "Coloread y descubrid", teaser: "Coloread los cuadros para descubrir un dibujo", hints: "Coloread solo los cuadros que tienen un círculo\nMirad el dibujo de lejos" },
    "jigsaw": { icon: "🧩", title: "Puzle de la foto", teaser: "Montad la foto para descubrir el sitio", hints: "Empezad por las esquinas\n¿Dónde se tomó la foto?" },
    "shadows": { icon: "👤", title: "¿De quién es la sombra?", teaser: "Una sombra negra: ¿de qué dibujo es?", hints: "Mirad la forma de la sombra\n¿Qué dibujo tiene exactamente esa forma?" },
    "photo-clue": { icon: "🔎", title: "¿Dónde es esto?", teaser: "Un trocito de una foto: ¿dónde se tomó?", hints: "Buscad a vuestro alrededor los colores y las formas de la foto\nPedid una tarjeta de pista: muestra más de la foto" },
    closeup: { question: "¿Dónde es esto?", caption: "Encontrad el sitio de la foto. Allí os espera la siguiente pista." },
    start: "Se entrega a los jugadores al comienzo",
    next: (p) => `El siguiente acertijo espera ${lower(p)}`,
    box: "¡La caja con candado!",
    treasure: (p) => `¡El tesoro espera ${lower(p)}!`,
    name: { home: "Juego rápido en casa", garden: "Juego rápido en el jardín", park: "Juego rápido en el parque" },
    intro: "¡Alguien ha escondido un tesoro! Resolved el acertijo, id al sitio que indica y encontrad allí el siguiente acertijo.",
    finale: "¡Habéis encontrado el tesoro! ¡Muy bien! 🎉",
    lead: (n) => `${n} acertijos impresos que llevan de un lugar a otro hasta el tesoro.`,
    facts: (ages, min) => `Edades: ${ages}\nDuración: unos ${min} minutos\nEquipos de 2–5`,
    bring: (lock) => (lock === "none" ? "Lápices\nUn pequeño tesoro (chuches, pegatinas)" : `Lápices\nUna caja con candado de ${lock} dígitos\nUn pequeño tesoro para la caja`),
    cutPieces: "Recorta las piezas del puzle de la foto antes de esconderlas.",
    hintCards: "Guarda contigo las tarjetas de pista de \"¿Dónde es esto?\" y dáselas en orden solo al equipo que esté atascado.",
    prep: (lock) =>
      "Imprime las páginas.\nEsconde cada acertijo en el lugar al que lleva el acertijo anterior." +
      (lock === "none" ? "\nEsconde el tesoro en el lugar al que lleva el último acertijo." : "\nPon en el candado el código de la página de organizadores y deja la caja a la vista."),
    safety: "No escondas acertijos en el horno, en los fogones, junto a los enchufes ni en el botiquín.",
  },
};

// "Under the bed" reads well after "waits": "waits under the bed" (and
// "Debajo de la cama": "espera debajo de la cama").
function lower(p) {
  return /^[A-Z][a-z]/.test(p) ? p[0].toLowerCase() + p.slice(1) : p;
}

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hasError = (plan) => (plan.problems || []).some((p) => p.level === "error");

/** Settings for a puzzle whose message is a place, or null if it doesn't fit. */
function messageSettings(tool, message, { lang, where, age, seed }) {
  const level = LEVEL[age];
  if (tool === "symbols") {
    const s = { message, set: "pigpen", shuffle: age === "10-13" || age === "13+", seed };
    return hasError(planSymbols(s)) ? null : s;
  }
  if (tool === "letter-maze") {
    const s = { message, level, seed };
    return hasError(planLetterMaze(s)) ? null : s;
  }
  if (tool === "word-search") {
    const s = { words: WORDS[lang][where], message, level, seed };
    return hasError(planWordSearch(s)) ? null : s;
  }
  if (tool === "codes") return message.trim() ? { message, code: "morse" } : null;
  if (tool === "classic-ciphers") {
    const s = { message, method: "atbash", help: age !== "13+" };
    return hasError(planCiphers(s)) ? null : s;
  }
  return null;
}

/** Settings and code for the puzzle that opens the lock. */
function codeSettings(tool, digits, { age, rng, fixed = "" }) {
  for (let tries = 0; tries < 40; tries++) {
    let code = fixed;
    while (code.length < digits) {
      const d = String(Math.floor(rng() * 10));
      // Distinct digits: needed for bulls and cows, kinder for everyone.
      // Counting can't give a 0.
      if (!code.includes(d) && !(code === "" && d === "0") && !(tool === "count" && d === "0")) code += d;
    }
    const seed = 1 + Math.floor(rng() * 9999);
    let s;
    if (tool === "count") s = { code, level: "easy", set: "fruit", seed };
    else if (tool === "picture-sums") s = { code, level: "easy", set: "fruit", seed };
    else if (tool === "matchstick") s = { code, kind: age === "7-10" ? "add" : "mix", ops: age === "7-10" ? "plus" : "both", seed };
    // One more piece than digits, at least five: a shape worth fitting.
    else if (tool === "pentomino") s = { code, pieces: Math.max(5, digits + 1), cell: 20, grid: true, cutout: true, paper: "A4", answerKey: true, seed };
    else s = { message: code, level: LEVEL[age], seed };
    const plan =
      tool === "count" ? planCount(s)
      : tool === "picture-sums" ? planPictureSums(s)
      : tool === "matchstick" ? planMatchsticks(s)
      : tool === "pentomino" ? planPentomino(s)
      : planBulls({ code, level: s.level, seed });
    if (!hasError(plan)) return { code, settings: s };
  }
  return null;
}

/** How many places the organiser names for n puzzles. */
export function placesNeeded(n, lock) {
  return lock === "none" ? n : n - 1;
}

/** Minutes the game takes, roughly. */
export function quickMinutes(n, age) {
  return Math.round((n * (MINUTES[age] || 7) + 5) / 5) * 5;
}

/**
 * The plan of a quick game.
 * places: the hiding places in order, placesNeeded(n, lock) of them.
 * pictures: for each place a picture id, "" for none, or nothing to find it
 * from the place's words (pictures are used for ages 5–7, who can't read).
 * photos: for each place, a photo of it or nothing: a data URL (a jigsaw of
 * the photo) or { src, use: "jigsaw" | "closeup", crop } (closeup: a small
 * part of it, crop as photo-clue keeps it). Any age.
 * story: a story's id (stories.js), told on a card and as the phone game's opening.
 * Returns a template ({ name, theme, play, page, stations }) or { problems }.
 */
export function quickPlan({ lang = "he", where = "home", ages = "7-10", lock = "3", n = 4, places = [], pictures = [], photos = [], story = "", name = "", seed = Date.now(), code = "" }) {
  const L = lang === "he" || lang === "es" ? lang : "en";
  const T = TEXT[L];
  const age = AGES.includes(ages) ? ages : "7-10";
  const w = WHERES.includes(where) ? where : "home";
  const count = Math.min(MAX_STATIONS, Math.max(MIN_STATIONS, n | 0));
  const want = placesNeeded(count, lock);
  const spots = places.map((p) => String(p || "").trim());
  const missing = [];
  for (let i = 0; i < want; i++) if (!spots[i]) missing.push(i);
  if (missing.length) return { problems: [{ level: "error", code: "quick-missing-place", places: missing }] };
  const dupes = spots.slice(0, want).filter((p, i, a) => a.indexOf(p) !== i);
  if (dupes.length) return { problems: [{ level: "error", code: "quick-same-place", place: dupes[0] }] };

  const rng = mulberry32(seed >>> 0 || 1);
  const tools = MESSAGE_TOOLS[age];
  const stations = [];
  let drawn = 0; // picture puzzles so far: they take turns
  const messages = lock === "none" ? count : count - 1;
  for (let i = 0; i < messages; i++) {
    const place = spots[i];
    const s = 1 + Math.floor(rng() * 9999);
    const ph = typeof photos[i] === "string" ? { src: photos[i], use: "jigsaw" } : photos[i] || {};
    const photo = typeof ph.src === "string" && ph.src.startsWith("data:image/") ? ph.src : "";
    const pic = age === "5-7" && !photo ? (pictures[i] === undefined ? pictureFor(place) : pictureById(pictures[i])) : null;
    let tool = tools[i];
    let settings;
    let answer = place;
    if (photo && ph.use === "closeup") {
      // A small part of the photo, and two hint cards that show more of it.
      tool = "photo-clue";
      const c = ph.crop || { x: 0.35, y: 0.35, w: 0.3, h: 0.3 };
      settings = { ...T.closeup, location: place, hints: 2, shape: "rect", gray: false, paper: "A5", landscape: false, answerKey: true, cropX: c.x, cropY: c.y, cropW: c.w, cropH: c.h };
    } else if (photo) {
      tool = "jigsaw";
      const [rows, cols] = PIECES[age];
      settings = { source: "image", message: "", rows, cols, tabs: true, labels: "none", cutStyle: "solid", paper: "A4", landscape: false, answerKey: true, seed: s };
    } else if (pic) {
      // No reading: the picture shows the place. Typed on a phone, its name will do too.
      tool = PICTURE_TOOLS[drawn++ % PICTURE_TOOLS.length];
      const scene = w === "home" ? "home" : "garden";
      const base = { answer: pic.id, where: scene, seed: s };
      if (tool === "picture-diff") settings = { ...base, level: "easy", mode: "missing" };
      else if (tool === "colour-reveal") settings = { ...base, level: "medium", mode: "shapes" };
      else settings = { ...base, level: "easy" };
      const named = pic[L] || pic.en;
      if (named !== place) answer = `${place}|${named}`;
    } else {
      settings = messageSettings(tool, place, { lang: L, where: w, age, seed: s });
      // A place that doesn't fit this puzzle goes in signs instead.
      if (!settings) {
        tool = "symbols";
        settings = messageSettings(tool, place, { lang: L, where: w, age, seed: s });
      }
    }
    if (!settings) return { problems: [{ level: "error", code: "quick-bad-place", place }] };
    const last = i === count - 1;
    stations.push({
      type: tool,
      settings,
      ...(photo ? { image: photo } : {}),
      fields: {
        icon: T[tool].icon,
        title: T[tool].title,
        location: i === 0 ? T.start : spots[i - 1],
        teaser: T[tool].teaser,
        answer,
        opens: last ? T.treasure(place) : T.next(place),
        hints: T[tool].hints,
      },
    });
  }
  if (lock !== "none") {
    const tool = CODE_TOOL[age];
    const made = codeSettings(tool, Number(lock), { age, rng, fixed: code });
    if (!made) return { problems: [{ level: "error", code: "quick-no-code" }] };
    stations.push({
      type: tool,
      settings: made.settings,
      fields: {
        icon: T[tool].icon,
        title: T[tool].title,
        location: count === 1 ? T.start : spots[count - 2],
        teaser: T[tool].teaser,
        answer: made.code,
        code: made.code,
        lockType: "digits",
        lockDigits: lock,
        opens: T.box,
        hints: T[tool].hints,
      },
    });
  }
  const minutes = quickMinutes(count, age);
  const title = name.trim() || T.name[w];
  return {
    name: title,
    theme: w === "home" ? "flowers" : "desert",
    play: { intro: storyById(story) ? storyText(story, L) : T.intro, finale: T.finale },
    ...(storyById(story) ? { story } : {}),
    page: {
      where: w === "home" ? "indoor" : "outdoor",
      title,
      lead: T.lead(count),
      facts: T.facts(age, minutes),
      bring: T.bring(lock),
      prep:
        T.prep(lock) +
        (stations.some((st) => st.type === "jigsaw") ? `\n${T.cutPieces}` : "") +
        (stations.some((st) => st.type === "photo-clue") ? `\n${T.hintCards}` : ""),
      safety: T.safety,
    },
    stations,
  };
}

// --- Teams on different routes ------------------------------------------------

export const MAX_TEAMS = 4;
const TEAMS = {
  he: [
    { name: "הקבוצה הכחולה", mark: "●", colour: "#1f5fbf" },
    { name: "הקבוצה האדומה", mark: "■", colour: "#c0392b" },
    { name: "הקבוצה הירוקה", mark: "▲", colour: "#2e8b57" },
    { name: "הקבוצה הכתומה", mark: "◆", colour: "#d97706" },
  ],
  en: [
    { name: "Blue team", mark: "●", colour: "#1f5fbf" },
    { name: "Red team", mark: "■", colour: "#c0392b" },
    { name: "Green team", mark: "▲", colour: "#2e8b57" },
    { name: "Orange team", mark: "◆", colour: "#d97706" },
  ],
  es: [
    { name: "Equipo azul", mark: "●", colour: "#1f5fbf" },
    { name: "Equipo rojo", mark: "■", colour: "#c0392b" },
    { name: "Equipo verde", mark: "▲", colour: "#2e8b57" },
    { name: "Equipo naranja", mark: "◆", colour: "#d97706" },
  ],
};
const TEAM_PREP = {
  he: (n) => `${n} קבוצות, כל אחת במסלול משלה: בכל מקום מחביאים כרטיס אחד לכל קבוצה, בצבע ובסימן שלה. כל הקבוצות פותחות את אותה תיבה בסוף.`,
  en: (n) => `${n} teams, each on its own route: every place holds one card for each team, in its colour and mark. All the teams open the same box at the end.`,
  es: (n) => `${n} equipos, cada uno con su propia ruta: en cada lugar hay una tarjeta para cada equipo, con su color y su símbolo. Al final, todos los equipos abren la misma caja.`,
};

/** The places that change order between teams (the treasure's place stays last). */
export function rotatingPlaces(n) {
  // With a lock every place moves; without, the treasure's place stays last.
  // Either way that leaves n - 1.
  return n - 1;
}

/** How many teams can play without two of them at the same place at the same step. */
export function maxTeams(n) {
  return Math.min(MAX_TEAMS, rotatingPlaces(n));
}

/**
 * One plan for each team: the same places, each team in another order, so
 * that at every step the teams are at different places. The same puzzles in
 * the same order (fair), each with its own message, and one code for the box.
 * Returns { plans } or { problems }.
 */
export function quickTeamPlans(args) {
  const teams = Math.max(1, Math.min(maxTeams(args.n), args.teams | 0 || 1));
  const L = args.lang === "he" || args.lang === "es" ? args.lang : "en";
  const seed = args.seed ?? Date.now();
  if (teams === 1) {
    const plan = quickPlan({ ...args, seed });
    return plan.problems ? plan : { plans: [plan] };
  }
  const want = placesNeeded(args.n, args.lock);
  const spots = args.places.slice(0, want);
  const m = rotatingPlaces(args.n);
  const group = `${seed.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const plans = [];
  let code = "";
  for (let k = 0; k < teams; k++) {
    // Each place keeps its own picture and photo on every team's route.
    const turn = (list = []) => Array.from({ length: want }, (_, j) => (j < m ? list[(j + k) % m] : list[j]));
    const plan = quickPlan({ ...args, places: turn(spots), pictures: args.pictures ? turn(args.pictures) : [], photos: turn(args.photos), seed: seed + k * 7919, code });
    if (plan.problems) return plan;
    if (args.lock !== "none") code = plan.stations[plan.stations.length - 1].fields.code;
    const team = { group, k, of: teams, ...TEAMS[L][k] };
    plan.team = team;
    plan.name = `${plan.name} · ${team.name}`;
    plan.page.title = plan.name;
    plan.page.prep = `${TEAM_PREP[L](teams)}\n${plan.page.prep}`;
    plans.push(plan);
  }
  return { plans };
}
