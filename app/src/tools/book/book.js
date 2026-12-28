// Book cipher: the text is laid out on printed pages by this code (not left
// to the browser), so every word's page, line and place in the line are
// known. Clues are number groups pointing at words or letters that spell
// the message.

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

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/**
 * The letters and digits of a word, for matching: no niqqud or accents (Spanish Ñ
 * kept as a letter of its own), Latin in capitals, Hebrew finals as regular letters.
 */
export function letters(word) {
  const folded = word.replace(/[ñÑ]/g, "\u0001");
  return [...folded.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en").replace(/\u0001/g, "Ñ")]
    .filter((ch) => /[\p{L}\p{N}]/u.test(ch))
    .map((ch) => FINALS[ch] || ch);
}

/** Paragraphs of words; a word without letters or digits (a dash) is kept for printing but not counted. */
export function tokenize(text) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim().split(/\s+/).filter(Boolean))
    .filter((p) => p.length)
    .map((words) => {
      let n = 0;
      return words.map((w) => {
        const l = letters(w);
        return { text: w, letters: l, n: l.length ? ++n : 0 }; // n: place in the paragraph
      });
    });
}

/**
 * Break the paragraphs into lines and pages.
 * measure(text) gives a word's width; space is the width of a space;
 * lineWidth and linesPerPage are the page's. A paragraph starts a new line.
 * Returns pages: [[{ paragraph, words: [{ text, letters, n, inLine }] }]].
 */
export function layoutText(paragraphs, { measure, space, lineWidth, linesPerPage }) {
  const lines = [];
  paragraphs.forEach((words, p) => {
    let line = null;
    let width = 0;
    for (const word of words) {
      const w = measure(word.text);
      if (line && width + space + w > lineWidth) {
        lines.push(line);
        line = null;
      }
      if (!line) {
        line = { paragraph: p + 1, first: lines.length === 0 || lines[lines.length - 1].paragraph !== p + 1, words: [] };
        width = w;
      } else width += space + w;
      line.words.push(word);
    }
    if (line) lines.push(line);
  });
  const pages = [];
  for (let i = 0; i < lines.length; i += linesPerPage) pages.push(lines.slice(i, i + linesPerPage));
  // Number the counted words within each line.
  for (const page of pages) {
    for (const line of page) {
      let k = 0;
      line.words = line.words.map((w) => ({ ...w, inLine: w.letters.length ? ++k : 0 }));
    }
  }
  return pages;
}

/**
 * Pages of a real book, as the user copied them: [{ number, text }], each
 * non-empty line of the text being one line of the book's page.
 * Returns pages shaped like layoutText's, for planBookCipher.
 */
export function bookPages(entries) {
  return entries.map((entry) =>
    entry.text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        let k = 0;
        const words = l.split(/\s+/).map((w) => {
          const ls = letters(w);
          return { text: w, letters: ls, n: 0, inLine: ls.length ? ++k : 0 };
        });
        return { paragraph: 0, first: false, words };
      }),
  );
}

/** Every counted word with its references. */
function wordIndex(pages, pageNumbers) {
  const list = [];
  pages.forEach((page, pg) =>
    page.forEach((line, ln) =>
      line.words.forEach((w) => {
        if (w.inLine) list.push({ ...w, page: pageNumbers?.[pg] ?? pg + 1, line: ln + 1, paragraph: line.paragraph });
      }),
    ),
  );
  return list;
}

/**
 * Plan the clues.
 * unit: words (each message word is a word of the text), first (each letter
 * is the first letter of a word) or letters (each letter is a letter in a word).
 * refBy: line (page–line–word, without the page when there is one printed page) or paragraph (paragraph–word).
 * pageNumbers: the real book's page numbers, one per page.
 * Returns { clues: [[{ ref: [numbers], answer, target }]], problems, onePage }.
 */
export function planBookCipher({ pages, message, unit = "words", refBy = "line", seed = 1, pageNumbers = null }) {
  const problems = [];
  const msgWords = message.trim().split(/\s+/).filter((w) => letters(w).length);
  if (!msgWords.length) return { clues: [], problems: [{ level: "error", code: "no-message" }] };
  const rng = mulberry32(seed * 7919);
  const index = wordIndex(pages, pageNumbers);
  // A real book always needs its page number; a printed single page doesn't.
  const onePage = pages.length <= 1 && !pageNumbers;
  const used = new Set();
  const refOf = (w, letter) => {
    const base = refBy === "paragraph" ? [w.paragraph, w.n] : onePage ? [w.line, w.inLine] : [w.page, w.line, w.inLine];
    return letter ? [...base, letter] : base;
  };
  // A random candidate, preferring words not used yet, so clues spread over the text.
  const pick = (candidates) => {
    const fresh = candidates.filter((c) => !used.has(c.w));
    const pool = fresh.length ? fresh : candidates;
    const c = pool[Math.floor(rng() * pool.length)];
    used.add(c.w);
    return c;
  };

  const missing = new Set();
  const clues = msgWords.map((mw) => {
    const target = letters(mw);
    if (unit === "words") {
      const key = target.join("");
      const candidates = index.filter((w) => w.letters.join("") === key).map((w) => ({ w }));
      if (!candidates.length) {
        missing.add(mw);
        return [];
      }
      const { w } = pick(candidates);
      return [{ ref: refOf(w), answer: w.text, target: mw }];
    }
    return target.map((ch) => {
      const candidates =
        unit === "first"
          ? index.filter((w) => w.letters[0] === ch).map((w) => ({ w, k: 0 }))
          : index.flatMap((w) => w.letters.map((l, k) => (l === ch ? { w, k } : null)).filter(Boolean));
      if (!candidates.length) {
        missing.add(ch);
        return null;
      }
      const { w, k } = pick(candidates);
      return { ref: refOf(w, unit === "letters" ? k + 1 : 0), answer: w.text, letter: ch, target: ch };
    }).filter(Boolean);
  });
  if (missing.size) {
    problems.push({
      level: "error",
      code: unit === "words" ? "book-missing-words" : "book-missing-letters",
      items: [...missing].join(unit === "words" ? ", " : " "),
    });
  }
  return { clues, problems, onePage };
}
