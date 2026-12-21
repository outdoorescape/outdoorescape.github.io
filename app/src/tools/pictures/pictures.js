// Pictures of hiding places, for puzzles that children who can't read yet
// can solve: the picture shows where to go. Each has its name in Hebrew and
// English and the words that name it in a place's description.

export const PICTURES = [
  // At home
  { id: "sofa", emoji: "🛋️", where: "home", he: "ספה", en: "sofa", words: { he: ["ספה", "כרית", "סלון", "כורסה"], en: ["sofa", "couch", "cushion", "armchair"] } },
  { id: "bed", emoji: "🛏️", where: "home", he: "מיטה", en: "bed", words: { he: ["מיטה", "מיטת"], en: ["bed"] } },
  { id: "window", emoji: "🪟", where: "home", he: "חלון", en: "window", words: { he: ["חלון", "וילון"], en: ["window", "curtain"] } },
  { id: "plant", emoji: "🪴", where: "home", he: "עציץ", en: "plant pot", words: { he: ["עציץ", "צמח"], en: ["plant", "pot"] } },
  { id: "shoe", emoji: "👟", where: "home", he: "נעל", en: "shoe", words: { he: ["נעל", "נעליים", "נעלים"], en: ["shoe", "boot"] } },
  { id: "basket", emoji: "🧺", where: "home", he: "סל", en: "basket", words: { he: ["סל", "כביסה"], en: ["basket", "laundry"] } },
  { id: "socks", emoji: "🧦", where: "home", he: "גרביים", en: "socks", words: { he: ["גרב", "גרביים"], en: ["sock", "socks"] } },
  { id: "bath", emoji: "🛁", where: "home", he: "אמבטיה", en: "bath", words: { he: ["אמבטיה", "אמבט"], en: ["bath", "bathtub"] } },
  { id: "tv", emoji: "📺", where: "home", he: "טלוויזיה", en: "TV", words: { he: ["טלוויזיה", "טלויזיה"], en: ["tv", "television"] } },
  { id: "clock", emoji: "🕰️", where: "home", he: "שעון", en: "clock", words: { he: ["שעון"], en: ["clock"] } },
  { id: "teddy", emoji: "🧸", where: "home", he: "צעצועים", en: "toys", words: { he: ["צעצוע", "צעצועים", "דובי", "בובה"], en: ["toy", "toys", "teddy"] } },
  { id: "chair", emoji: "🪑", where: "home", he: "כיסא", en: "chair", words: { he: ["כיסא", "כסא", "ספסל"], en: ["chair", "bench", "stool"] } },
  { id: "books", emoji: "📚", where: "home", he: "ספרים", en: "books", words: { he: ["ספר", "ספרים", "מדף", "ספרייה"], en: ["book", "books", "shelf", "bookcase"] } },
  { id: "lamp", emoji: "💡", where: "home", he: "מנורה", en: "lamp", words: { he: ["מנורה", "נורה"], en: ["lamp", "light"] } },
  { id: "cereal", emoji: "🥣", where: "home", he: "דגנים", en: "cereal", words: { he: ["דגנים", "קערה"], en: ["cereal", "bowl"] } },
  { id: "door", emoji: "🚪", where: "home", he: "דלת", en: "door", words: { he: ["דלת", "שער"], en: ["door", "gate"] } },
  // Outside
  { id: "tree", emoji: "🌳", where: "out", he: "עץ", en: "tree", words: { he: ["עץ", "עצים"], en: ["tree"] } },
  { id: "flower", emoji: "🌷", where: "out", he: "פרחים", en: "flowers", words: { he: ["פרח", "פרחים", "ערוגה"], en: ["flower", "flowers", "flowerbed"] } },
  { id: "mailbox", emoji: "📫", where: "out", he: "תיבת דואר", en: "letterbox", words: { he: ["דואר"], en: ["letterbox", "mailbox", "postbox"] } },
  { id: "slide", emoji: "🛝", where: "out", he: "מגלשה", en: "slide", words: { he: ["מגלשה"], en: ["slide"] } },
  { id: "fountain", emoji: "🚰", where: "out", he: "ברזייה", en: "water fountain", words: { he: ["ברזייה", "ברזיה", "ברזיית", "ברז"], en: ["fountain", "tap"] } },
  { id: "sign", emoji: "🪧", where: "out", he: "שלט", en: "sign", words: { he: ["שלט"], en: ["sign"] } },
  { id: "ball", emoji: "⚽", where: "out", he: "כדור", en: "ball", words: { he: ["כדור"], en: ["ball"] } },
  { id: "bike", emoji: "🚲", where: "out", he: "אופניים", en: "bike", words: { he: ["אופניים"], en: ["bike", "bicycle"] } },
  { id: "car", emoji: "🚗", where: "out", he: "מכונית", en: "car", words: { he: ["מכונית", "רכב", "אוטו"], en: ["car"] } },
  { id: "bucket", emoji: "🪣", where: "out", he: "דלי", en: "bucket", words: { he: ["דלי", "משפך"], en: ["bucket", "watering"] } },
  { id: "rock", emoji: "🪨", where: "out", he: "סלע", en: "rock", words: { he: ["סלע", "אבן"], en: ["rock", "stone"] } },
  { id: "tent", emoji: "⛺", where: "out", he: "אוהל", en: "tent", words: { he: ["אוהל"], en: ["tent"] } },
];

export const pictureById = (id) => PICTURES.find((p) => p.id === id) || null;

// Pictures whose outline alone doesn't show what they are (thin parts,
// gaps, or a plain circle): no good for dot to dot.
const WEAK_OUTLINE = new Set(["sofa", "socks", "bath", "clock", "chair", "slide", "fountain", "sign", "ball", "bike"]);
/** Whether a picture's outline alone shows what it is. */
export const goodOutline = (p) => !!p && !WEAK_OUTLINE.has(p.id);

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
  // English plurals: "shoes" is "shoe".
  if (/^[a-z]{4,}s$/.test(token)) out.push(token.slice(0, -1));
  return out;
}

/** The picture a place's description names ("מתחת לכרית בסלון": the sofa), or null. */
export function pictureFor(place) {
  const tokens = String(place || "")
    .toLowerCase()
    .replace(/["'״׳.,!?()]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .flatMap(forms);
  for (const token of tokens)
    for (const p of PICTURES) if (p.words.he.includes(token) || p.words.en.includes(token)) return p;
  return null;
}
