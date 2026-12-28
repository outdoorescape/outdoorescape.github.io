// The nonogram as a phone card: the empty grid with its clues (the column
// clues stacked over each column, the row clues before each row), the squares
// the paper gives (filled black, or ×), tapping a square fills it, then ✗;
// and boxes for the code the picture shows. Left to right, as on the paper.
// The picture stays out of it. See play/PhoneCard.vue.
// A number or word too wide for a phone's screen (more than PHONE_MAX
// columns) is drawn one character under another, in a narrow grid that
// scrolls down, as phones do, instead of sideways.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planNonogram, textToPicture } from "./nonogram.js";
import { rasterize } from "./raster.js";

const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, parseInt(v, 10) || d));
export const PHONE_MAX = 12; // columns that fit a phone at a size to tap
const STACK_COLS = 9;
const STACK_ROWS = 11; // a character's rows, then an empty row before the next

/** The characters one under another, each drawn on its own. */
function stacked(text, weight) {
  const chars = [...String(text || "").trim()].filter((ch) => /\S/.test(ch));
  const picture = [];
  chars.forEach((ch, i) => {
    if (i) picture.push(Array(STACK_COLS).fill(0)); // the row between two
    picture.push(...rasterize(ch, STACK_ROWS, STACK_COLS, weight));
  });
  // Without the columns empty all the way down, at either side.
  const used = (c) => picture.some((row) => row[c]);
  let a = 0;
  let b = STACK_COLS - 1;
  while (a < b && !used(a)) a++;
  while (b > a && !used(b)) b--;
  return picture.map((row) => row.slice(a, b + 1));
}

/**
 * The phone's own picture, when it isn't the printed one (a code too wide,
 * drawn one character under another), else null. The tool prints its
 * answer key too (NonogramTool.vue).
 */
export function phonePicture(settings) {
  const s = { source: "text", text: "472", weight: "normal", cols: 26, ...settings };
  if (s.source === "draw" || clamp(s.cols, 3, 30, 26) <= PHONE_MAX) return null;
  if (![...String(s.text || "").trim()].some((ch) => /\S/.test(ch))) return null;
  return stacked(s.text, s.weight);
}

export function nonogramCard(settings, lang) {
  // The tool's defaults (NonogramTool.vue).
  const s = { source: "text", text: "472", weight: "normal", rows: 14, cols: 26, drawing: "", showGiven: true, seed: 1, ...settings };
  const rows = clamp(s.rows, 3, 30, 14);
  const cols = clamp(s.cols, 3, 30, 26);
  const draw = s.source === "draw";
  const stack = !draw && cols > PHONE_MAX && [...String(s.text || "").trim()].some((ch) => /\S/.test(ch));
  let picture;
  try {
    if (draw) picture = textToPicture(s.drawing, rows, cols);
    else picture = phonePicture(s) || rasterize(s.text, rows, cols, s.weight);
  } catch {
    return null; // a number or letter is drawn with the browser's fonts: no browser, no card
  }
  const plan = planNonogram(picture, { seed: Math.max(1, parseInt(s.seed, 10) || 1) });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const rtl = lang === "he";
  const T = (key, params) => tIn(lang === "es" ? "es" : rtl ? "he" : "en", key, params);

  const g = picture.map((row) => row.map(() => ""));
  if (s.showGiven) for (const [r, c] of plan.given) g[r][c] = picture[r][c] ? "#" : "×";
  const clue = (c) => (c.length ? c : [0]);

  const blocks = [
    { h: T("ng.sheet.title") },
    { p: T("ng.sheet.how") },
    ...(stack ? [{ p: T("ng.sheet.stacked"), b: 1 }] : []),
    {
      g,
      tap: "fill",
      top: plan.colClues.map((c) => clue(c).join("\n")),
      side: plan.rowClues.map((c) => clue(c).join(" ")),
      box: [5, 5],
      ltr: 1,
    },
  ];
  // A drawn picture is its own answer; letters or digits are read off.
  const code = draw ? [] : [...String(s.text || "").trim()].filter((ch) => /\S/.test(ch));
  if (code.length) {
    const fill = { fill: T("ng.sheet.code"), f: [code.length] };
    // Digits and Latin letters are written left to right, even in Hebrew.
    if (rtl && !/[\u0590-\u05ff]/.test(code.join(""))) fill.ltr = 1;
    blocks.push(fill);
  }
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
