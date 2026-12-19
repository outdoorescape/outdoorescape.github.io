// Red filter message: the message is printed in blue and buried in red
// noise. Red cellophane makes red look like the white paper, so only the
// blue (dark through the filter) stays visible.

// Red channel high: these disappear through a red filter. The purples and
// magentas look bluish to the eye, which camouflages the blue message.
export const NOISE_COLORS = [
  "#ef4444", "#f87171", "#fb7185", "#f97316", "#fca5a5", "#e11d48", "#fdba74",
  "#e879f9", "#f0abfc", "#e2b6ff", "#ec8fd6", "#e6a3f2",
];

// Red channel low: dark through a red filter. Lighter hides better, darker reads better.
export const MESSAGE_COLORS = { light: "#7fb2f5", medium: "#4f8ef0", dark: "#2b63d9" };

const DENSITY = { low: 0.6, medium: 1, high: 1.6 };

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

const HEBREW = [..."אבגדהוזחטיכלמנסעפצקרשת"];
const LATIN = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/** The red part of a #rrggbb colour, 0..1: how bright it looks through a red filter. */
export function redLevel(hex) {
  return parseInt(hex.slice(1, 3), 16) / 255;
}

/**
 * Font size (mm) so the message fills the area: try line lengths and keep
 * the largest size whose wrapped lines fit both ways.
 */
export function fitMessage(text, width, height, { charW = 0.62, lineH = 1.25 } = {}) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let best = { size: 0, lines: [] };
  const longest = Math.max(...words.map((w) => [...w].length));
  for (let cols = longest; cols <= Math.max(longest, [...text].length); cols++) {
    const lines = [];
    let cur = "";
    for (const w of words) {
      if (!cur) cur = w;
      else if ([...cur].length + 1 + [...w].length <= cols) cur += " " + w;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    const widest = Math.max(...lines.map((l) => [...l].length));
    const size = Math.min(width / (widest * charW), height / (lines.length * lineH));
    if (size > best.size) best = { size, lines };
  }
  return best;
}

/** Random red letters, scribbles and rings covering the area. */
export function makeNoise({ width, height, density = "medium", kinds = "both", rtl = true, seed = 1, letterSize = 20 }) {
  const rng = mulberry32(seed * 7919);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const area = width * height;
  const items = [];
  const k = DENSITY[density] || 1;

  if (kinds !== "scribbles") {
    const n = Math.round((area / (letterSize * letterSize)) * 2.2 * k);
    const abc = rtl ? HEBREW : LATIN;
    for (let i = 0; i < n; i++) {
      items.push({
        type: "letter",
        x: rng() * width,
        y: rng() * height,
        size: letterSize * (0.5 + rng() * 1.1),
        rot: (rng() - 0.5) * 70,
        char: pick(abc),
        color: pick(NOISE_COLORS),
      });
    }
  }
  if (kinds !== "letters") {
    const n = Math.round((area / 900) * k);
    for (let i = 0; i < n; i++) {
      let x = rng() * width;
      let y = rng() * height;
      let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      for (let j = 0; j < 4; j++) {
        const nx = x + (rng() - 0.5) * 40;
        const ny = y + (rng() - 0.5) * 40;
        d += ` Q${(x + (rng() - 0.5) * 40).toFixed(1)} ${(y + (rng() - 0.5) * 40).toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`;
        x = nx;
        y = ny;
      }
      items.push({ type: "path", d, width: 0.6 + rng() * 2.2, color: pick(NOISE_COLORS) });
    }
    const rings = Math.round((area / 2500) * k);
    for (let i = 0; i < rings; i++) {
      items.push({ type: "ring", x: rng() * width, y: rng() * height, r: 2 + rng() * 9, width: 0.8 + rng() * 2, color: pick(NOISE_COLORS) });
    }
  }
  // Shuffle so letters and scribbles interleave in drawing order.
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function planRedFilter({ message = "", shade = "medium" }) {
  const text = message.trim();
  if (!text) return { problems: [{ level: "error", code: "no-message" }] };
  const rtl = (text.match(/[֐-׿]/g) || []).length >= (text.match(/[A-Za-z]/g) || []).length;
  return { problems: [], text, rtl, color: MESSAGE_COLORS[shade] || MESSAGE_COLORS.medium };
}
