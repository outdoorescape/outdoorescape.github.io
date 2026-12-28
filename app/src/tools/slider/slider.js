// Slider decoder: characters drawn on a segment display (like a digital
// clock) are split in two. The card shows some segments of each character,
// the slider the rest; only at one position do the two complete the message.
//
// Coordinates are in a character box 1 wide and 2 tall.
import { alphabetOf, foldAccents } from "../../alphabets.js";

const P = {
  TL: [0, 0], TM: [0.5, 0], TR: [1, 0],
  ML: [0, 1], MM: [0.5, 1], MR: [1, 1],
  BL: [0, 2], BM: [0.5, 2], BR: [1, 2],
};
const seg = (a, b) => [...P[a], ...P[b]];

export const DISPLAYS = {
  // Seven segments: enough for digits, and the clearest shapes.
  seven: {
    a: seg("TL", "TR"), b: seg("TR", "MR"), c: seg("MR", "BR"), d: seg("BL", "BR"),
    e: seg("ML", "BL"), f: seg("TL", "ML"), g: seg("ML", "MR"),
  },
  // Sixteen segments plus two lower diagonals to the bottom middle (n, o),
  // which give V-like shapes.
  sixteen: {
    a1: seg("TL", "TM"), a2: seg("TM", "TR"), b: seg("TR", "MR"), c: seg("MR", "BR"),
    d1: seg("BL", "BM"), d2: seg("BM", "BR"), e: seg("ML", "BL"), f: seg("TL", "ML"),
    g1: seg("ML", "MM"), g2: seg("MM", "MR"), i: seg("TM", "MM"), l: seg("MM", "BM"),
    h: seg("TL", "MM"), j: seg("TR", "MM"), k: seg("MM", "BL"), m: seg("MM", "BR"),
    n: seg("ML", "BM"), o: seg("MR", "BM"),
  },
};

const w = (s) => s.split(" ");
// Shorthands for the sixteen-segment display.
const expand = (s) =>
  w(s).flatMap((x) => ({ a: ["a1", "a2"], d: ["d1", "d2"], g: ["g1", "g2"] })[x] || [x]);

const SEVEN_DIGITS = {
  0: "a b c d e f", 1: "b c", 2: "a b g e d", 3: "a b g c d", 4: "f g b c",
  5: "a f g c d", 6: "a f g e d c", 7: "a b c", 8: "a b c d e f g", 9: "a b c d f g",
};

// On sixteen segments the 0 is slashed and the 7 has a diagonal, so they
// differ from O, ס and ד.
const SIXTEEN_DIGITS = {
  0: "a b c d e f j k", 1: "b c", 2: "a b g e d", 3: "a b g c d", 4: "f g b c",
  5: "a f g c d", 6: "a f g e d c", 7: "a j k", 8: "a b c d e f g", 9: "a b c d f g",
};

const LATIN = {
  A: "a b c e f g", B: "a b c d i l g2", C: "a d e f", D: "a b c d i l", E: "a d e f g1",
  F: "a e f g1", G: "a c d e f g2", H: "b c e f g", I: "a d i l", J: "b c d e",
  K: "e f g1 j m", L: "d e f", M: "b c e f h j", N: "b c e f h m", O: "a b c d e f",
  P: "a b e f g", Q: "a b c d e f m", R: "a b e f g m", S: "a f g1 m d", T: "a i l",
  U: "b c d e f", V: "f n o b", W: "b c e f k m", X: "h j k m", Y: "h j l", Z: "a j k d",
};

// A first design of the Hebrew letters on the same grid. Final forms use
// the regular letter.
const HEBREW = {
  א: "h m b e", ב: "a b c d", ג: "a2 b o", ד: "a b c", ה: "a b c e", ו: "a1 i l",
  ז: "a i l", ח: "a b c e f", ט: "b c d e f h", י: "a2 b", כ: "a2 b c d2",
  ל: "f g o", מ: "a b c d f", נ: "a2 i l d1", ס: "a b c d e f", ע: "f n b c",
  פ: "a b c d i", צ: "h m b d", ק: "a b c k", ר: "a2 b c", ש: "b c d e f i l",
  ת: "a b c e d1",
};
const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

export const FONTS = {
  digits: { display: "seven", glyphs: mapValues(SEVEN_DIGITS, w) },
  latin: { display: "sixteen", glyphs: mapValues({ ...LATIN, ...SIXTEEN_DIGITS }, expand) },
  hebrew: { display: "sixteen", glyphs: mapValues({ ...HEBREW, ...SIXTEEN_DIGITS }, expand) },
};

function mapValues(obj, fn) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v)]));
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which font a message needs: digits only, Hebrew, or Latin. */
export function fontFor(text) {
  const chars = [...text].filter((c) => /\S/.test(c));
  if (chars.length && chars.every((c) => /[0-9]/.test(c))) return "digits";
  return chars.some((c) => /[א-ת]/.test(c)) ? "hebrew" : "latin";
}

// Segments draw Spanish accented letters without the accent (Á as A); Ñ has
// no segment shape, so "auto" cuts a message with Ñ into fragments instead.
function normalize(ch, font) {
  if (font === "hebrew") return FINALS[ch] || ch;
  return foldAccents(ch).toUpperCase();
}

/** Does the message need real letters (not segments)? Hebrew, or Spanish Ñ. */
export const needsFragments = (text) => fontFor(text) === "hebrew" || /ñ/i.test(text);

/**
 * Plan the slider.
 * settings: { message, extra: decoy places on the slider, seed }
 * Returns slots (card and slider segments per character), the whole slider
 * (with decoys), the winning offset and problems.
 */
export function planSlider({ message = "", extra = 6, seed = 1 }) {
  const text = message.trim().replace(/\s+/g, " ");
  if (!text) return { problems: [{ level: "error", code: "no-message" }] };
  const fontName = fontFor(text);
  const font = FONTS[fontName];
  const names = Object.keys(DISPLAYS[font.display]);
  const rng = mulberry32(seed * 7919);
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const unknown = [];
  const slots = [...text].map((ch) => {
    if (ch === " ") return { char: " ", card: [], slider: [] };
    const c = normalize(ch, fontName);
    const segs = font.glyphs[c];
    if (!segs) {
      unknown.push(ch);
      return { char: ch, card: [], slider: [] };
    }
    // About half on each side, at least one on each when possible.
    const mixed = shuffle(segs);
    const onCard = Math.min(mixed.length - 1, Math.max(1, Math.round(mixed.length / 2)));
    return { char: c, card: mixed.slice(0, onCard).sort(), slider: mixed.slice(onCard).sort() };
  });
  if (unknown.length) {
    return { problems: [{ level: "error", code: "unsupported", chars: [...new Set(unknown)].join(" ") }] };
  }

  const n = slots.length;
  const extraSlots = Math.max(1, parseInt(extra, 10) || 0);
  const offset = Math.floor(rng() * (extraSlots + 1));
  // Decoys look like real halves: a few random segments each.
  const sizes = slots.filter((s) => s.slider.length).map((s) => s.slider.length);
  const typical = sizes.length ? Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length) : 2;
  const decoy = () => shuffle(names).slice(0, Math.max(1, typical + Math.floor(rng() * 3) - 1)).sort();
  const slider = Array.from({ length: n + extraSlots }, (_, i) =>
    i >= offset && i < offset + n ? slots[i - offset].slider : decoy(),
  );

  return { problems: [], font: fontName, display: font.display, segments: names, slots, slider, offset, text };
}

/** What a player sees with the slider at `offset`: card plus slider per slot. */
export function seenAt(plan, offset) {
  return plan.slots.map((slot, i) => [...new Set([...slot.card, ...(plan.slider[i + offset] || [])])].sort());
}

/** The character a set of segments spells, if any. */
export function readGlyph(plan, segs) {
  const key = [...segs].sort().join(" ");
  const glyphs = FONTS[plan.font].glyphs;
  return Object.keys(glyphs).find((c) => [...glyphs[c]].sort().join(" ") === key) ?? null;
}

// ---------------------------------------------------------------------------
// Half letters (window slider): the sleeve shows the top half of each
// character above one long window; the strip inside carries the bottom
// halves among decoys, so the characters only complete at one position.

const HALF_ALPHABETS = {
  digits: [..."0123456789"],
  hebrew: [...alphabetOf("he")],
  latin: [...alphabetOf("en")],
};
// Decoys for a Spanish message (Ñ, an accent or ¿ ¡) include Ñ.
const decoyAlphabet = (font, text) =>
  font === "latin" && /[ñáéíóúü¿¡]/i.test(text) ? [...alphabetOf("es")] : HALF_ALPHABETS[font];

export function planHalves({ message = "", extra = 6, seed = 1 }) {
  const text = message.trim().replace(/\s+/g, " ");
  if (!text) return { problems: [{ level: "error", code: "no-message" }] };
  const font = fontFor(text);
  const rng = mulberry32(seed * 7919);
  const chars = [...text];
  // Decoys come from the message's own kind of characters, and never repeat
  // the character just beside them, so wrong positions stay plausible.
  const pool = [...new Set([...decoyAlphabet(font, text), ...chars.filter((c) => c !== " ")])];
  const extraSlots = Math.max(1, parseInt(extra, 10) || 0);
  const offset = Math.floor(rng() * (extraSlots + 1));
  const strip = [];
  for (let i = 0; i < chars.length + extraSlots; i++) {
    if (i >= offset && i < offset + chars.length) strip.push(chars[i - offset]);
    else {
      let c;
      do c = pool[Math.floor(rng() * pool.length)];
      while (c === strip[i - 1]);
      strip.push(c);
    }
  }
  return { problems: [], font, rtl: font === "hebrew", slots: chars, strip, offset, text };
}

// ---------------------------------------------------------------------------
// Fragments (overlay slider, any script): each character in the regular font
// is cut into random polygon pieces inside its box; the card shows some
// pieces, the transparency the others. Boxes are unit squares (0..1).

/** Split a convex polygon by the line through p with direction d. */
export function splitPolygon(poly, p, d) {
  const side = (q) => d[0] * (q[1] - p[1]) - d[1] * (q[0] - p[0]);
  const a = [];
  const b = [];
  for (let i = 0; i < poly.length; i++) {
    const q = poly[i];
    const r = poly[(i + 1) % poly.length];
    const sq = side(q);
    const sr = side(r);
    (sq >= 0 ? a : b).push(q);
    if ((sq > 0 && sr < 0) || (sq < 0 && sr > 0)) {
      const t = sq / (sq - sr);
      const x = [q[0] + t * (r[0] - q[0]), q[1] + t * (r[1] - q[1])];
      a.push(x);
      b.push(x);
    }
  }
  return [a, b].filter((pl) => pl.length >= 3);
}

export function polygonArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

/** Cut the unit square into `count` pieces with random straight cuts. */
export function makePieces(rng, count = 6) {
  let pieces = [[[0, 0], [1, 0], [1, 1], [0, 1]]];
  while (pieces.length < count) {
    // Cut the largest piece through a point near its middle, so pieces stay even.
    pieces.sort((x, y) => polygonArea(y) - polygonArea(x));
    const big = pieces.shift();
    const cx = big.reduce((s, q) => s + q[0], 0) / big.length;
    const cy = big.reduce((s, q) => s + q[1], 0) / big.length;
    const ang = rng() * Math.PI;
    const p = [cx + (rng() - 0.5) * 0.15, cy + (rng() - 0.5) * 0.15];
    const parts = splitPolygon(big, p, [Math.cos(ang), Math.sin(ang)]);
    pieces.push(...(parts.length === 2 ? parts : [big]));
  }
  return pieces;
}

/** Deal pieces to the card and the slider: about half the area each, never all to one side. */
function dealPieces(rng, pieces) {
  const order = pieces.map((_, i) => i).sort(() => rng() - 0.5);
  const card = [];
  const slider = [];
  let cardArea = 0;
  for (const i of order) {
    const area = polygonArea(pieces[i]);
    if (cardArea + area / 2 <= 0.5 && card.length < pieces.length - 1) {
      card.push(pieces[i]);
      cardArea += area;
    } else slider.push(pieces[i]);
  }
  if (!card.length) card.push(slider.pop());
  return { card, slider };
}

export function planFragments({ message = "", extra = 6, seed = 1, pieces = 6 }) {
  const text = message.trim().replace(/\s+/g, " ");
  if (!text) return { problems: [{ level: "error", code: "no-message" }] };
  const font = fontFor(text);
  const rng = mulberry32(seed * 7919);
  const chars = [...text];
  const split = (char) => (char === " " ? { char, card: [], slider: [] } : { char, ...dealPieces(rng, makePieces(rng, pieces)) });
  const slots = chars.map(split);

  const pool = [...new Set([...decoyAlphabet(font, text), ...chars.filter((c) => c !== " ")])];
  const extraSlots = Math.max(1, parseInt(extra, 10) || 0);
  const offset = Math.floor(rng() * (extraSlots + 1));
  const strip = [];
  for (let i = 0; i < chars.length + extraSlots; i++) {
    if (i >= offset && i < offset + chars.length) {
      const s = slots[i - offset];
      strip.push({ char: s.char, pieces: s.slider });
    } else {
      const decoy = split(pool[Math.floor(rng() * pool.length)]);
      strip.push({ char: decoy.char, pieces: decoy.slider });
    }
  }
  return { problems: [], mode: "fragments", font, rtl: font === "hebrew", slots, strip, offset, text };
}
