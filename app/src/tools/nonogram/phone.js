// The nonogram as a phone card: the empty grid with its clues (the column
// clues stacked over each column, the row clues before each row), the squares
// the paper gives (filled black, or ×), tapping a square fills it, then ✗;
// and boxes for the code the picture shows. Left to right, as on the paper.
// The picture stays out of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planNonogram, textToPicture } from "./nonogram.js";
import { rasterize } from "./raster.js";

const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, parseInt(v, 10) || d));

export function nonogramCard(settings, lang) {
  // The tool's defaults (NonogramTool.vue).
  const s = { source: "text", text: "472", weight: "normal", rows: 14, cols: 26, drawing: "", showGiven: true, seed: 1, ...settings };
  const rows = clamp(s.rows, 3, 30, 14);
  const cols = clamp(s.cols, 3, 30, 26);
  const draw = s.source === "draw";
  let picture;
  try {
    picture = draw ? textToPicture(s.drawing, rows, cols) : rasterize(s.text, rows, cols, s.weight);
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
