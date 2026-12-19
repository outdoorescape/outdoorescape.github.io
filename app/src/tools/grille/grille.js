// Grille cipher: lay out a cover text, then choose one letter per secret
// character, in reading order, so that a sheet with windows cut over those
// letters reveals the secret when placed over the text.
//
// Two layouts produce the same thing, a list of letters with their positions
// in mm:
//   flow: ordinary typeset text; positions are measured in the browser
//         (see flowMeasure.js).
//   grid: every character in a fixed-size cell, typewriter style (pure,
//         computed here).

export const PAPER = {
  A4: { w: 210, h: 297, marginX: 16, marginY: 14, mark: 6, titlePt: 18, maxPt: 15 },
  A5: { w: 148, h: 210, marginX: 11, marginY: 10, mark: 5, titlePt: 14, maxPt: 12 },
  A6: { w: 105, h: 148, marginX: 7, marginY: 7, mark: 4, titlePt: 10, maxPt: 9 },
};

export const MIN_PT = 5;
export const PT_TO_MM = 0.3528;
export const MIN_COMFORT_WINDOW_MM = 2.4; // narrower windows are hard to cut by hand

// grid mode: cell geometry relative to font size (13.5pt font in 3.55 x 7mm cells)
const CELL_W_RATIO = 0.746;
const ROW_H_RATIO = 1.47;
const PARA_GAP_ROWS = 0.5;

// flow mode
export const FLOW_FONT = '"Frank Ruhl Libre", "David", serif';
export const FLOW_LINE_HEIGHT = 1.65;
export const FLOW_PARA_GAP_EM = 0.5;

// ---------------------------------------------------------------- text

const FINALS = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };

export function makeNormalizer({ finals = true, caseFold = true } = {}) {
  return (ch) => {
    let c = ch;
    if (finals && FINALS[c]) c = FINALS[c];
    if (caseFold) c = c.toLowerCase();
    return c;
  };
}

export function isRtl(text) {
  const rtl = (text.match(/[֐-ࣿ]/g) || []).length;
  const ltr = (text.match(/[A-Za-zÀ-ɏЀ-ӿ]/g) || []).length;
  return rtl >= ltr;
}

export function splitParagraphs(text) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function wrapParagraph(text, maxCols) {
  const lines = [];
  let current = "";
  for (let word of text.split(" ")) {
    // Hard-break words longer than a whole line.
    while ([...word].length > maxCols) {
      if (current) {
        lines.push(current);
        current = "";
      }
      const chars = [...word];
      lines.push(chars.slice(0, maxCols).join(""));
      word = chars.slice(maxCols).join("");
    }
    if (!word) continue;
    if (!current) current = word;
    else if ([...current].length + 1 + [...word].length <= maxCols) current += " " + word;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const LTR_CHAR = /[0-9A-Za-zÀ-ɏЀ-ӿ]/;
const RTL_CHAR = /[֐-ࣿ]/;
const JOINER = /[.,:/]/; // stays inside a run when between two run chars, e.g. 3.14

/**
 * Visual column of each character in a grid line. Cells are placed one by one
 * from the line's start side, so a run in the opposite direction (a number
 * inside Hebrew, or Hebrew inside English) has to be mirrored to read right.
 */
export function visualColumns(chars, rtl) {
  const opposite = rtl ? LTR_CHAR : RTL_CHAR;
  const cols = chars.map((_, i) => i);
  let i = 0;
  while (i < chars.length) {
    if (!opposite.test(chars[i])) {
      i++;
      continue;
    }
    let j = i;
    while (
      j + 1 < chars.length &&
      (opposite.test(chars[j + 1]) ||
        (JOINER.test(chars[j + 1]) && j + 2 < chars.length && opposite.test(chars[j + 2])))
    ) {
      j++;
    }
    for (let k = i; k <= j; k++) cols[k] = i + j - k;
    i = j + 1;
  }
  return cols;
}

// ------------------------------------------------------------ geometry

export function frameGeometry(paper, hasTitle) {
  const p = PAPER[paper] || PAPER.A4;
  const frameW = p.w - 2 * p.marginX;
  const frameH = p.h - 2 * p.marginY;
  const titleMm = hasTitle ? p.titlePt * PT_TO_MM * 1.9 : 0;
  const gridTop = p.mark + 1 + titleMm;
  const gridH = frameH - gridTop - p.mark - 1;
  const gridW = frameW - p.mark; // half a mark of padding on each side
  return { ...p, paper, frameW, frameH, titleMm, gridTop, gridH, gridW };
}

/**
 * The secret's characters in the order a player meets them when reading the
 * windows (right to left in RTL text). A number inside a Hebrew secret is
 * written left to right, so its digits are met last-digit-first: for "13"
 * the "3" window comes first and the "1" window sits to its left.
 */
export function revealOrder(secret, rtl) {
  const chars = [...secret];
  const cols = visualColumns(chars, rtl);
  const out = new Array(chars.length);
  chars.forEach((ch, i) => (out[cols[i]] = ch));
  return out.filter((ch) => !/\s/.test(ch));
}

/**
 * Sort cells into the order a player reads the windows: lines top to bottom,
 * and within a line from the start side (right in RTL text). This differs from
 * the text's stored order wherever a number or a foreign word sits in a line.
 */
export function sortReadingOrder(cells, rtl) {
  const mid = (c) => c.x + c.w / 2;
  cells.sort((a, b) => a.row - b.row || (rtl ? mid(b) - mid(a) : mid(a) - mid(b)));
  cells.forEach((c, i) => (c.id = i));
  return cells;
}

/** Everything both layouts need from the settings. */
export function prepare(settings) {
  const paragraphs = splitParagraphs(settings.cover || "");
  const norm = makeNormalizer(settings);
  const rtl = isRtl(settings.cover || "");
  const target = revealOrder(settings.secret || "", rtl).map(norm);
  const problems = [];
  if (!paragraphs.length) problems.push({ level: "error", code: "no-cover" });
  if (!target.length) problems.push({ level: "error", code: "no-secret" });
  return {
    paragraphs,
    norm,
    target,
    problems,
    rtl,
    geo: frameGeometry(settings.paper, !!(settings.title || "").trim()),
    fixedPt: parseFloat(settings.fontPt) || null,
    bold: !!settings.bold, // bold letters are wider, so flowing text must be re-measured
  };
}

/** The window cut over a letter: a little larger than the letter itself. */
export function flowWindow(box, fontMm) {
  const w = Math.max(box.w + fontMm * 0.16, fontMm * 0.45);
  const h = fontMm * 1.1;
  // The text box is centred higher than the letters, which sit on the baseline.
  const cy = box.y + box.h / 2 + fontMm * 0.07;
  return { x: box.x + box.w / 2 - w / 2, y: cy - h / 2, w, h };
}

function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/**
 * Turn measured letter boxes (in the text's stored order) into a layout.
 * Rows are found from the boxes' vertical positions, then the cells are put
 * in the order players read them.
 * boxes: [{ char, pIdx, x, y, w, h }] in mm, relative to the text block.
 */
export function flowLayoutFromBoxes(boxes, { fontPt, width, height, maxHeight, rtl = true }) {
  const fontMm = fontPt * PT_TO_MM;
  const lineH = fontMm * FLOW_LINE_HEIGHT;
  let row = -1;
  let rowY = -Infinity;
  const cells = boxes.map((b, id) => {
    const cy = b.y + b.h / 2;
    if (Math.abs(cy - rowY) > lineH * 0.4) {
      row += 1;
      rowY = cy;
    }
    return { id, row, char: b.char, pIdx: b.pIdx, x: b.x, y: b.y, w: b.w, h: b.h, win: flowWindow(b, fontMm) };
  });
  sortReadingOrder(cells, rtl);
  return {
    mode: "flow",
    fontPt,
    width,
    height,
    fits: height <= maxHeight + 0.01,
    rows: row + 1,
    cells,
    charW: median(cells.map((c) => c.w)),
    lineH,
  };
}

// ---------------------------------------------------------- grid layout

export function gridLayoutAt(paragraphs, fontPt, geo, rtl = true) {
  const fMm = fontPt * PT_TO_MM;
  const cellW = fMm * CELL_W_RATIO;
  const rowH = fMm * ROW_H_RATIO;
  const cols = Math.floor(geo.gridW / cellW);
  const width = cols * cellW;
  const winW = cellW * 1.06;
  const winH = rowH * 0.8;
  const cells = [];
  let y = 0;
  let row = 0;
  paragraphs.forEach((para, pIdx) => {
    if (pIdx > 0) y += rowH * PARA_GAP_ROWS;
    for (const line of wrapParagraph(para, cols)) {
      const chars = [...line];
      const vcols = visualColumns(chars, rtl);
      chars.forEach((char, i) => {
        if (/\s/.test(char)) return;
        const col = vcols[i];
        const x = rtl ? width - (col + 1) * cellW : col * cellW; // from the left edge
        cells.push({
          id: cells.length, pIdx, row, col, char, x, y, w: cellW, h: rowH,
          win: { x: x + cellW / 2 - winW / 2, y: y + (rowH - winH) / 2, w: winW, h: winH },
        });
      });
      row += 1;
      y += rowH;
    }
  });
  sortReadingOrder(cells, rtl);
  return { mode: "grid", fontPt, cellW, rowH, cols, cells, height: y, rows: row, width, charW: cellW, lineH: rowH };
}

/** Largest font that fits the grid area, or the fixed size if given. */
export function gridLayout({ paragraphs, geo, fixedPt, rtl }) {
  if (fixedPt) {
    const l = gridLayoutAt(paragraphs, fixedPt, geo, rtl);
    return { ...l, fits: l.height <= geo.gridH };
  }
  for (let pt = geo.maxPt; pt >= MIN_PT; pt -= 0.25) {
    const l = gridLayoutAt(paragraphs, pt, geo, rtl);
    if (l.height <= geo.gridH) return { ...l, fits: true };
  }
  return { ...gridLayoutAt(paragraphs, MIN_PT, geo, rtl), fits: false };
}

// -------------------------------------------------------------- solver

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

/** Characters the secret needs more often than the cover text has them. */
export function findMissing(cells, target, norm) {
  const have = new Map();
  for (const c of cells) {
    const k = norm(c.char);
    have.set(k, (have.get(k) || 0) + 1);
  }
  const need = new Map();
  for (const t of target) need.set(t, (need.get(t) || 0) + 1);
  const missing = [];
  for (const [ch, n] of need) {
    const h = have.get(ch) || 0;
    if (h < n) missing.push({ ch, need: n, have: h });
  }
  return missing;
}

/** Horizontal and vertical gaps between two windows (0 when they overlap). */
function gaps(a, b) {
  return {
    dx: Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)),
    dy: Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)),
  };
}

/**
 * Pick cells for the target characters, in reading order.
 * spacing: "strict" (windows never close, not even diagonally), "loose"
 * (not side by side or straight above each other), "none".
 * Returns { solution } or { solution: null, reason: "order" | "spacing" | "timeout", stuckAt }.
 */
export function solve(layout, target, { norm, seed = 1, spread = true, spacing = "strict", stepLimit = 400000 }) {
  const { cells } = layout;
  const minDx = layout.charW * 0.5;
  const minDy = layout.lineH * 0.5;
  const n = target.length;
  const N = cells.length;
  const positions = new Map();
  cells.forEach((c, i) => {
    const k = norm(c.char);
    if (!positions.has(k)) positions.set(k, []);
    positions.get(k).push(i);
  });

  // Latest index each target char may use and still leave room for the rest.
  const maxIdx = new Array(n);
  let limit = N;
  for (let t = n - 1; t >= 0; t--) {
    let best = -1;
    for (const p of positions.get(target[t]) || []) if (p < limit) best = p;
    if (best < 0) return { solution: null, reason: "order", stuckAt: t };
    maxIdx[t] = best;
    limit = best;
  }

  const rng = mulberry32(seed * 7919);
  const jitter = target.map(() => rng());
  const step = N / n;
  const chosen = [];
  const dead = new Set();
  let steps = 0;

  function clashes(cand) {
    if (spacing === "none") return false;
    for (let i = chosen.length - 1; i >= 0; i--) {
      const prev = chosen[i];
      if (cand.row - prev.row > 1) break; // chosen is in reading order
      const { dx, dy } = gaps(cand.win, prev.win);
      if (spacing === "strict" ? dx < minDx && dy < minDy : (dy === 0 && dx < minDx) || (dx === 0 && dy < minDy)) {
        return true;
      }
    }
    return false;
  }

  function dfs(t, start) {
    if (t === n) return true;
    if (++steps > stepLimit) return false;
    if (start > maxIdx[t]) return false;

    const curRow = cells[start].row;
    let key = t + "|" + start;
    for (let i = chosen.length - 1; i >= 0 && curRow - chosen[i].row <= 1; i--) {
      key += "|" + chosen[i].id;
    }
    if (dead.has(key)) return false;

    const cands = (positions.get(target[t]) || []).filter(
      (p) => p >= start && p <= maxIdx[t] && !clashes(cells[p]),
    );
    if (spread) {
      const ideal = (t + 0.25 + jitter[t] * 0.5) * step;
      cands.sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal));
    } else if (cands.length > 1) {
      // Earliest first, but let the seed swap the first few for variety.
      const k = Math.floor(rng() * Math.min(3, cands.length));
      [cands[0], cands[k]] = [cands[k], cands[0]];
    }

    for (const p of cands) {
      chosen.push(cells[p]);
      if (dfs(t + 1, p + 1)) return true;
      chosen.pop();
      if (steps > stepLimit) return false;
    }
    dead.add(key);
    return false;
  }

  if (dfs(0, 0)) return { solution: [...chosen] };
  return { solution: null, reason: steps > stepLimit ? "timeout" : "spacing" };
}

// ------------------------------------------------------------ pipeline

/**
 * Place the windows on a finished layout.
 * problems: list of { level: "error" | "warning", code, ...data }.
 */
export function placeWindows(prep, layout, { seed = 1, spread = true } = {}) {
  const { target, norm, fixedPt, geo } = prep;
  const problems = [];
  if (!layout.fits) problems.push({ level: "error", code: "too-long", fixedPt, paper: geo.paper });

  const missing = findMissing(layout.cells, target, norm);
  let solution = [];
  let spacingUsed = null;

  if (missing.length) {
    problems.push({ level: "error", code: "missing-chars", missing });
  } else {
    let result;
    for (const spacing of ["strict", "loose", "none"]) {
      result = solve(layout, target, { norm, seed, spread, spacing });
      if (result.solution) {
        solution = result.solution;
        spacingUsed = spacing;
        break;
      }
      if (result.reason === "order") break;
    }
    if (!result.solution) {
      problems.push(
        result.reason === "order"
          ? { level: "error", code: "wrong-order", at: result.stuckAt, char: target[result.stuckAt] }
          : { level: "error", code: "no-arrangement" },
      );
    }
  }

  if (solution.length) {
    // Letters per window: with too few, the secret is easy to spot without the grille.
    const ratio = layout.cells.length / solution.length;
    if (spacingUsed === "loose") problems.push({ level: "warning", code: "diagonal-touch" });
    if (spacingUsed === "none") problems.push({ level: "warning", code: "adjacent" });
    if (ratio < 6) problems.push({ level: "warning", code: "dense", ratio });
    const windowMm = median(solution.map((c) => c.win.w));
    if (windowMm < MIN_COMFORT_WINDOW_MM) problems.push({ level: "warning", code: "small-windows", windowMm });
  }

  return { problems, solution, spacingUsed };
}

/** Grid mode end to end (no browser needed). */
export function buildGrille(settings) {
  const prep = prepare(settings);
  if (prep.problems.length) return { problems: prep.problems, solution: [], layout: null };
  const layout = gridLayout(prep);
  const placed = placeWindows(prep, layout, settings);
  return { ...placed, layout, geo: prep.geo, rtl: prep.rtl };
}
