// Scytale: a strip of paper wound edge to edge around a rod. The message is
// written in rows along the rod, so unwound the strip shows the letters
// interleaved; only a rod of the right thickness lines them up again.
//
// Geometry (all mm): a strip of width w wound around a rod of circumference C
// sits at angle θ with sin θ = w / C. One turn uses L = C / cos θ of strip
// and advances p = w / cos θ along the rod. With R letters per turn, the
// letters are L / R apart on the strip and row r of the message runs along
// the rod, one letter per turn.
import { alphabetOf, foldAccents } from "../../alphabets.js";
import { PT_TO_MM } from "../../print/paper.js";

export const PAPER_THICKNESS = 0.1; // the strip's own thickness adds to the rod's diameter
export const MIN_TURNS = 3; // fewer and the strip reads almost as plain text
const LETTER_PITCH_EM = 1.25; // closest letter spacing that stays legible

const HEBREW = [...alphabetOf("he")];
const LATIN = [...alphabetOf("en")];
const SPANISH = [...alphabetOf("es")];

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

export function isRtl(text) {
  const rtl = (text.match(/[֐-ࣿ]/g) || []).length;
  const ltr = (text.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  return rtl >= ltr;
}

/**
 * Filler letters that blend in with the message. A Spanish message (one with
 * Ñ, an accent or ¿ ¡) gets the Spanish alphabet, Ñ included. It follows the
 * message alone, so the printed strip and the phone's strip stay the same.
 */
function fillerAlphabet(chars, rtl) {
  if (rtl) return HEBREW;
  const spanish = chars.some((c) => /[ñáéíóúü¿¡]/i.test(c));
  const letters = chars.map(foldAccents).filter((c) => /[A-Za-zÑñ]/.test(c));
  const lower = letters.filter((c) => c === c.toLowerCase()).length;
  const abc = spanish ? SPANISH : LATIN;
  return lower > letters.length / 2 ? abc.map((c) => c.toLowerCase()) : abc;
}

/** Strip and rod measurements for a rod diameter and strip width. */
export function windingGeometry(rodD, stripW) {
  const C = Math.PI * (rodD + PAPER_THICKNESS);
  const sin = stripW / C;
  const cos = Math.sqrt(Math.max(0, 1 - sin * sin));
  return { C, sin, cos, turnLength: C / cos, advance: stripW / cos };
}

/**
 * Plan the strip.
 * settings: { message, rodD, stripW, fontPt, lettersPerTurn (0 = auto),
 *             keepSpaces, filler: "random" | "dots", seed }
 * Returns measurements, the letters of the strip in order, the message grid
 * (rows around the rod x turns along it) and a list of problems.
 */
export function planScytale(settings) {
  const { message = "", keepSpaces = false, filler = "random", seed = 1 } = settings;
  const rodD = +settings.rodD;
  const stripW = +settings.stripW;
  const fontPt = +settings.fontPt;
  const problems = [];
  const rtl = isRtl(message);

  const chars = [...message.trim().replace(/\s+/g, " ")].filter((c) => keepSpaces || c !== " ");
  if (!chars.length) problems.push({ level: "error", code: "no-message" });
  if (!(rodD > 0)) problems.push({ level: "error", code: "bad-rod" });
  if (!(stripW > 0)) problems.push({ level: "error", code: "bad-strip" });
  if (problems.length) return { problems, rtl };

  const geo = windingGeometry(rodD, stripW);
  if (geo.sin > 0.6) {
    problems.push({ level: "error", code: "strip-too-wide", maxW: Math.floor(geo.C * 0.6) });
    return { problems, rtl };
  }

  const fontMm = fontPt * PT_TO_MM;
  const maxPerTurn = Math.max(1, Math.floor(geo.turnLength / (fontMm * LETTER_PITCH_EM)));
  if (fontMm > stripW * 0.85) problems.push({ level: "warning", code: "font-wider-than-strip" });

  const n = chars.length;
  let perTurn;
  if (+settings.lettersPerTurn > 0) {
    perTurn = +settings.lettersPerTurn;
    if (perTurn > maxPerTurn) problems.push({ level: "warning", code: "crowded", maxPerTurn });
  } else {
    // As few turns as possible (a forgiving rod size) but at least MIN_TURNS.
    perTurn = Math.max(1, Math.min(maxPerTurn, Math.ceil(n / MIN_TURNS)));
  }
  const turns = Math.ceil(n / perTurn);
  if (turns < 2) problems.push({ level: "warning", code: "one-turn" });

  // Pad the message to a full grid.
  const rng = mulberry32(seed * 7919);
  const alphabet = fillerAlphabet(chars, rtl);
  const cells = chars.map((char) => ({ char, filler: false }));
  while (cells.length < perTurn * turns) {
    const char = filler === "dots" ? "·" : alphabet[Math.floor(rng() * alphabet.length)];
    cells.push({ char, filler: true });
  }

  // grid[r][t]: row r around the rod, turn t along it. The message fills row
  // by row, so each row read along the rod is a consecutive piece of it.
  const grid = Array.from({ length: perTurn }, (_, r) =>
    Array.from({ length: turns }, (_, t) => cells[r * turns + t]),
  );
  // On the strip, each turn lists one letter of every row.
  const strip = [];
  for (let t = 0; t < turns; t++) for (let r = 0; r < perTurn; r++) strip.push(grid[r][t]);

  const pitch = geo.turnLength / perTurn;
  // A rod of the wrong size shifts each turn by π·Δd; across the turns the
  // rows drift. Allow half a letter's drift in total.
  const tolerance = turns > 1 ? (pitch * 0.5) / (Math.PI * (turns - 1)) : rodD * 0.25;
  if (tolerance < 0.5) problems.push({ level: "warning", code: "tight-tolerance", tolerance });
  const fillers = cells.length - n;
  if (fillers > n * 0.5) problems.push({ level: "warning", code: "many-fillers", fillers });

  return {
    problems,
    rtl,
    rodD,
    stripW,
    fontPt,
    ...geo,
    perTurn,
    maxPerTurn,
    turns,
    pitch,
    strip,
    grid,
    stripLength: strip.length * pitch,
    rodLength: turns * geo.advance,
    tolerance,
    fillers,
  };
}

/**
 * Cut the strip into pieces that fit the page, and place them in columns.
 * frame: { frameW, frameH } of the page in mm. Returns pages of pieces:
 * { index, x, y, first, count, length } where first/count index the strip.
 */
export function layoutStrip(plan, frame, { gap = 7, labelH = 7 } = {}) {
  const side = (frame.mark || 0) + 3; // keep clear of the corner marks
  const usable = frame.frameH - 2 * labelH;
  const perPiece = Math.max(1, Math.floor(usable / plan.pitch));
  const width = frame.frameW - 2 * side;
  const perPage = Math.max(1, Math.floor((width + gap) / (plan.stripW + gap)));
  const pieces = [];
  for (let first = 0; first < plan.strip.length; first += perPiece) {
    pieces.push({ index: pieces.length, first, count: Math.min(perPiece, plan.strip.length - first) });
  }
  const pages = [];
  pieces.forEach((piece, i) => {
    const col = i % perPage;
    if (col === 0) pages.push([]);
    const offset = col * (plan.stripW + gap);
    // Hebrew pieces run right to left across the page.
    piece.x = plan.rtl ? frame.frameW - side - offset - plan.stripW : side + offset;
    piece.y = labelH;
    piece.length = piece.count * plan.pitch;
    pages[pages.length - 1].push(piece);
  });
  return { pages, pieces: pieces.length, perPiece };
}

/** Does a paper tube template for the rod fit on the page? */
export function rodTemplate(plan, frame, { tab = 10, margin = 15, minHeight = 120 } = {}) {
  const width = plan.C - Math.PI * PAPER_THICKNESS; // the tube itself, without the strip
  // Long enough to hold comfortably, beyond the wound strip.
  const height = Math.min(frame.frameH - 30, Math.max(minHeight, plan.rodLength + 2 * margin));
  return { width, height, tab, fits: width + tab <= frame.frameW - 4, enough: height >= plan.rodLength };
}
