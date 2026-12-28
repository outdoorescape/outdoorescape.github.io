// Pictures of hiding places, for puzzles that children who can't read yet
// can solve: the picture shows where to go. Each has its name in Hebrew,
// English and Spanish and the words that name it in a place's description.

import { foldAccents } from "../../alphabets.js";


export const PICTURES = [
  // At home
  { id: "sofa", emoji: "🛋️", where: "home", he: "ספה", en: "sofa", es: "sofá", words: { he: ["ספה", "כרית", "סלון", "כורסה"], en: ["sofa", "couch", "cushion", "armchair"], es: ["sofá", "cojín", "salón", "sillón"] } },
  { id: "bed", emoji: "🛏️", where: "home", he: "מיטה", en: "bed", es: "cama", words: { he: ["מיטה", "מיטת"], en: ["bed"], es: ["cama"] } },
  { id: "window", emoji: "🪟", where: "home", he: "חלון", en: "window", es: "ventana", words: { he: ["חלון", "וילון"], en: ["window", "curtain"], es: ["ventana", "cortina"] } },
  { id: "plant", emoji: "🪴", where: "home", he: "עציץ", en: "plant pot", es: "maceta", words: { he: ["עציץ", "צמח"], en: ["plant", "pot"], es: ["maceta", "planta", "tiesto"] } },
  { id: "shoe", emoji: "👟", where: "home", he: "נעל", en: "shoe", es: "zapato", words: { he: ["נעל", "נעליים", "נעלים"], en: ["shoe", "boot"], es: ["zapato", "zapatilla", "bota"] } },
  { id: "basket", emoji: "🧺", where: "home", he: "סל", en: "basket", es: "cesto", words: { he: ["סל", "כביסה"], en: ["basket", "laundry"], es: ["cesto", "cesta", "colada"] } },
  { id: "socks", emoji: "🧦", where: "home", he: "גרביים", en: "socks", es: "calcetines", words: { he: ["גרב", "גרביים"], en: ["sock", "socks"], es: ["calcetín", "calcetines"] } },
  { id: "bath", emoji: "🛁", where: "home", he: "אמבטיה", en: "bath", es: "bañera", words: { he: ["אמבטיה", "אמבט"], en: ["bath", "bathtub"], es: ["bañera", "baño"] } },
  { id: "tv", emoji: "📺", where: "home", he: "טלוויזיה", en: "TV", es: "tele", words: { he: ["טלוויזיה", "טלויזיה"], en: ["tv", "television"], es: ["tele", "televisión", "televisor"] } },
  { id: "clock", emoji: "🕰️", where: "home", he: "שעון", en: "clock", es: "reloj", words: { he: ["שעון"], en: ["clock"], es: ["reloj"] } },
  { id: "teddy", emoji: "🧸", where: "home", he: "צעצועים", en: "toys", es: "juguetes", words: { he: ["צעצוע", "צעצועים", "דובי", "בובה"], en: ["toy", "toys", "teddy"], es: ["juguete", "juguetes", "peluche", "muñeca"] } },
  { id: "chair", emoji: "🪑", where: "home", he: "כיסא", en: "chair", es: "silla", words: { he: ["כיסא", "כסא", "ספסל"], en: ["chair", "bench", "stool"], es: ["silla", "banco", "taburete"] } },
  { id: "books", emoji: "📚", where: "home", he: "ספרים", en: "books", es: "libros", words: { he: ["ספר", "ספרים", "מדף", "ספרייה"], en: ["book", "books", "shelf", "bookcase"], es: ["libro", "libros", "estantería", "estante", "librería"] } },
  { id: "lamp", emoji: "💡", where: "home", he: "מנורה", en: "lamp", es: "lámpara", words: { he: ["מנורה", "נורה"], en: ["lamp", "light"], es: ["lámpara", "luz"] } },
  { id: "cereal", emoji: "🥣", where: "home", he: "דגנים", en: "cereal", es: "cereales", words: { he: ["דגנים", "קערה"], en: ["cereal", "bowl"], es: ["cereales", "cuenco", "tazón"] } },
  { id: "door", emoji: "🚪", where: "home", he: "דלת", en: "door", es: "puerta", words: { he: ["דלת", "שער"], en: ["door", "gate"], es: ["puerta", "verja"] } },
  // Outside
  { id: "tree", emoji: "🌳", where: "out", he: "עץ", en: "tree", es: "árbol", words: { he: ["עץ", "עצים"], en: ["tree"], es: ["árbol", "árboles"] } },
  { id: "flower", emoji: "🌷", where: "out", he: "פרחים", en: "flowers", es: "flores", words: { he: ["פרח", "פרחים", "ערוגה"], en: ["flower", "flowers", "flowerbed"], es: ["flor", "flores", "parterre", "macetero"] } },
  { id: "mailbox", emoji: "📫", where: "out", he: "תיבת דואר", en: "letterbox", es: "buzón", words: { he: ["דואר"], en: ["letterbox", "mailbox", "postbox"], es: ["buzón", "correo"] } },
  { id: "slide", emoji: "🛝", where: "out", he: "מגלשה", en: "slide", es: "tobogán", words: { he: ["מגלשה"], en: ["slide"], es: ["tobogán"] } },
  { id: "fountain", emoji: "🚰", where: "out", he: "ברזייה", en: "water fountain", es: "fuente", words: { he: ["ברזייה", "ברזיה", "ברזיית", "ברז"], en: ["fountain", "tap"], es: ["fuente", "grifo"] } },
  { id: "sign", emoji: "🪧", where: "out", he: "שלט", en: "sign", es: "cartel", words: { he: ["שלט"], en: ["sign"], es: ["cartel", "letrero", "señal"] } },
  { id: "ball", emoji: "⚽", where: "out", he: "כדור", en: "ball", es: "pelota", words: { he: ["כדור"], en: ["ball"], es: ["pelota", "balón"] } },
  { id: "bike", emoji: "🚲", where: "out", he: "אופניים", en: "bike", es: "bici", words: { he: ["אופניים"], en: ["bike", "bicycle"], es: ["bici", "bicicleta"] } },
  { id: "car", emoji: "🚗", where: "out", he: "מכונית", en: "car", es: "coche", words: { he: ["מכונית", "רכב", "אוטו"], en: ["car"], es: ["coche"] } },
  { id: "bucket", emoji: "🪣", where: "out", he: "דלי", en: "bucket", es: "cubo", words: { he: ["דלי", "משפך"], en: ["bucket", "watering"], es: ["cubo", "regadera"] } },
  { id: "rock", emoji: "🪨", where: "out", he: "סלע", en: "rock", es: "roca", words: { he: ["סלע", "אבן"], en: ["rock", "stone"], es: ["roca", "piedra"] } },
  { id: "tent", emoji: "⛺", where: "out", he: "אוהל", en: "tent", es: "tienda de campaña", words: { he: ["אוהל"], en: ["tent"], es: ["tienda", "campaña"] } },
];

export const pictureById = (id) => PICTURES.find((p) => p.id === id) || null;

/** The pictures of a setting first (home, or outside for garden and park), then the rest. */
export function picturesFor(where) {
  const here = where === "home" ? "home" : "out";
  return [...PICTURES.filter((p) => p.where === here), ...PICTURES.filter((p) => p.where !== here)];
}

// Hebrew joins little words to the next: "לכרית" is "ל" + "כרית".
const PREFIXES = "בהולמשכ";
function forms(token) {
  const out = [token];
  for (let k = 1; k <= 2 && k < token.length - 1; k++) {
    if (![...token.slice(0, k)].every((ch) => PREFIXES.includes(ch))) break;
    out.push(token.slice(k));
  }
  // English and Spanish plurals: "shoes" is "shoe", "zapatos" is "zapato".
  if (/^[a-zñ]{4,}s$/.test(token)) out.push(token.slice(0, -1));
  return out;
}

// Spanish words are matched without their accents: "sofa" and "sofá" are one.
const fold = (w) => foldAccents(w).toLowerCase();
const WORDS = new Map();
const wordsOf = (p) => {
  if (!WORDS.has(p)) WORDS.set(p, new Set([...p.words.he, ...p.words.en, ...(p.words.es || []).map(fold)]));
  return WORDS.get(p);
};

/** The picture a place's description names ("מתחת לכרית בסלון": the sofa), or null. */
export function pictureFor(place) {
  const tokens = String(place || "")
    .toLowerCase()
    .replace(/["'״׳.,!?()¿¡:;]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(fold)
    .flatMap(forms);
  for (const token of tokens)
    for (const p of PICTURES) if (wordsOf(p).has(token)) return p;
  return null;
}
