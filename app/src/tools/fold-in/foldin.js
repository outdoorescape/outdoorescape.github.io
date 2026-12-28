// Fold-in: a block of text whose lines hide a secret in their outer strips.
// Each line has `cols` cells: a strip of `strip` cells at each edge and a
// middle of cover (filler) text. Folding the page so that line A (the inner
// edge of the left strip) meets line B (the inner edge of the right strip)
// hides the middle behind, and the two strips join into the secret.
//
// Cells are kept in reading order ("logical"): cell 0 is the first one read,
// on the right for Hebrew and on the left for English. In reading order the
// folded line is simply the first `strip` cells followed by the last `strip`
// cells, in both languages.

const HEBREW = /[\u05D0-\u05EA]/;
const LATIN = /[A-Za-z]/;
// Filler letters: the common ones of each language (rare ones would stand out).
const LETTERS = {
  he: [..."אבגדהוזחטיכלמנסעפצקרשת"],
  en: [..."ABCDEFGHIJKLMNOPRSTUW"],
  es: [..."ABCDEFGHIJLMNÑOPRSTUVZ"],
};

/**
 * "he" when the text has more Hebrew letters than Latin ones; otherwise "es"
 * when it has Spanish accents or ñ, or the studio speaks Spanish; else "en".
 */
export function detectScript(text, ui = "en") {
  const he = (text.match(/[\u05D0-\u05EA]/g) || []).length;
  const en = (text.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  if (he > 0 && he >= en) return "he";
  return /[ñáéíóúü¿¡]/i.test(text) || ui === "es" ? "es" : "en";
}

function random(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIRROR = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<" };

/**
 * Text in display order for one cell per character: in a Hebrew line, runs of
 * digits and Latin letters keep reading left to right (and brackets mirror);
 * in an English line, runs of Hebrew read right to left. It is its own
 * inverse for the same text.
 */
export function displayOrder(text, rtl) {
  const chars = [...text];
  const isOther = (ch) => (rtl ? /[0-9A-Za-z]/.test(ch) : HEBREW.test(ch));
  const isJoin = (ch) => (rtl ? /[.,:\-/]/.test(ch) : ch === " ");
  const out = [];
  let i = 0;
  while (i < chars.length) {
    if (!isOther(chars[i])) {
      out.push(rtl ? MIRROR[chars[i]] || chars[i] : chars[i]);
      i++;
      continue;
    }
    // A run: "other" characters, possibly joined by a separator between two of them.
    let j = i + 1;
    while (j < chars.length && (isOther(chars[j]) || (isJoin(chars[j]) && j + 1 < chars.length && isOther(chars[j + 1])))) j++;
    out.push(...chars.slice(i, j).reverse());
    i = j;
  }
  return out.join("");
}

/** Wrap text into lines of at most `width` characters, breaking long words. */
export function wrapText(text, width) {
  const lines = [];
  let broken = false;
  let cur = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while ([...word].length > width) {
      if (cur) lines.push(cur);
      cur = "";
      lines.push([...word].slice(0, width).join(""));
      word = [...word].slice(width).join("");
      broken = true;
    }
    if (!word) continue;
    if (!cur) cur = word;
    else if ([...cur].length + 1 + [...word].length <= width) cur += " " + word;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return { lines, broken };
}

/** An endless stream of filler characters: the cover text, repeated, or made-up words. */
function fillerStream(cover, mode, script, rnd) {
  let source;
  if (mode === "letters") source = [...cover].filter((ch) => /\p{L}|\p{N}/u.test(ch)).map((ch) => ch.toUpperCase());
  else source = [...cover.replace(/\s+/g, " ").trim()];
  let pos = 0;
  let wrapped = false;
  let used = 0;
  const abc = LETTERS[script];
  const made = () => {
    if (mode === "letters") return abc[Math.floor(rnd() * abc.length)];
    // Made-up words of 2–6 letters.
    if (made.left === undefined || made.left <= 0) {
      if (made.left === 0) {
        made.left = -1;
        return " ";
      }
      made.left = 2 + Math.floor(rnd() * 5);
    }
    made.left--;
    return abc[Math.floor(rnd() * abc.length)];
  };
  return {
    next() {
      used++;
      if (!source.length) return made();
      if (pos >= source.length) {
        pos = 0;
        wrapped = true;
        if (mode !== "letters") return " ";
      }
      return source[pos++];
    },
    get wrapped() {
      return wrapped;
    },
    get generated() {
      return !source.length;
    },
    get used() {
      return used;
    },
  };
}

/**
 * Plan a fold-in.
 * settings: { secret, cover, cols, strip (0 = auto, a quarter of the line),
 *             maxRows, mode: "text" | "letters", seed, extraLines, lang }
 * lang: the studio's language, to tell Spanish from English in plain Latin text.
 * extraLines: lines of cover text only, split above and below the secret's
 * lines, so the block looks more like a page of text.
 * Returns { problems, rtl, script, cols, strip, rows, secretLines, firstSecret }
 * where rows[r] is the line's cells in reading order: [{ ch, outer }].
 */
export function planFoldIn({ secret = "", cover = "", cols = 32, strip = 0, maxRows = 30, mode = "text", seed = 1, extraLines = 0, lang = "en" }) {
  const problems = [];
  const text = secret.replace(/\s+/g, " ").trim();
  if (!text) return { problems: [{ level: "error", code: "no-message" }], rows: [] };
  const script = detectScript(text, lang);
  const rtl = script === "he";
  const s = strip > 0 ? Math.floor(strip) : Math.max(1, Math.round(cols / 4));
  if (cols - 2 * s < 4) return { problems: [{ level: "error", code: "fold-strip-wide", max: Math.floor((cols - 4) / 2) }], rows: [], rtl };

  // The secret, one line per folded line (2 × strip characters).
  let secretLines;
  if (mode === "letters") {
    const letters = [...text].filter((ch) => /\p{L}|\p{N}/u.test(ch)).map((ch) => ch.toUpperCase());
    secretLines = [];
    for (let i = 0; i < letters.length; i += 2 * s) secretLines.push(letters.slice(i, i + 2 * s).join(""));
  } else {
    const w = wrapText(text, 2 * s);
    secretLines = w.lines;
    if (w.broken) problems.push({ level: "warning", code: "fold-word-broken", width: 2 * s });
  }
  if (!secretLines.length) return { problems: [{ level: "error", code: "no-message" }], rows: [], rtl };
  if (secretLines.length > maxRows) {
    problems.push({ level: "error", code: "fold-too-long", rows: secretLines.length, max: maxRows, chars: maxRows * 2 * s });
    return { problems, rows: [], rtl, script, cols, strip: s };
  }

  const rnd = random(seed);
  const filler = fillerStream(cover, mode, script, rnd);
  const abc = LETTERS[script];
  let padded = 0;
  let extra = Math.max(0, Math.floor(extraLines) || 0);
  if (secretLines.length + extra > maxRows) {
    extra = maxRows - secretLines.length;
    problems.push({ level: "warning", code: "fold-extra-trimmed", n: extra });
  }
  const before = Math.ceil(extra / 2);
  const specs = [...Array(before).fill(null), ...secretLines, ...Array(extra - before).fill(null)];
  const take = (n) => {
    let out = "";
    for (let i = 0; i < n; i++) out += filler.next();
    return mode === "letters" ? out : displayOrder(out, rtl);
  };
  const rows = specs.map((line) => {
    // A line of cover text only.
    if (line === null) return [...take(cols)].map((ch, i) => ({ ch, outer: i < s || i >= cols - s }));
    const shown = [...displayOrder(line, rtl)];
    // Letters mode: a short last line is completed with random letters.
    while (mode === "letters" && shown.length < 2 * s) {
      shown.push(abc[Math.floor(rnd() * abc.length)]);
      padded++;
    }
    while (shown.length < 2 * s) shown.push(" ");
    const cells = [...shown.slice(0, s), ...take(cols - 2 * s), ...shown.slice(s)];
    return cells.map((ch, i) => ({ ch, outer: i < s || i >= cols - s, secret: i < s || i >= cols - s }));
  });

  if (filler.generated) problems.push({ level: "info", code: "fold-generated" });
  else if (filler.wrapped) problems.push({ level: "warning", code: "fold-cover-short", need: filler.used });
  if (padded) problems.push({ level: "info", code: "fold-padded", n: padded });

  return { problems, rtl, script, cols, strip: s, rows, secretLines, firstSecret: before, mode };
}

/** Cells of each line from left to right, as printed. */
export function visualRows(plan) {
  return plan.rows.map((row) => (plan.rtl ? [...row].reverse() : row).map((c) => c.ch));
}

/**
 * Simulate the fold on printed lines (left to right): keep the left and right
 * strips, put them side by side, and read the result in the page's direction.
 */
export function foldPrinted(printed, strip, rtl) {
  return printed.map((cells) => {
    const joined = [...cells.slice(0, strip), ...cells.slice(cells.length - strip)];
    return (rtl ? joined.reverse() : joined).join("");
  });
}
