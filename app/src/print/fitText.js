// Wrapping a short message into lines that fill a box as large as possible.

/**
 * Font size so the message fills the area: try line lengths and keep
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
