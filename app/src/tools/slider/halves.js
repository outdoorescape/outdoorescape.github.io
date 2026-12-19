// Vertical layout (mm) of the window slider's sleeve panel for a font size.
// Letters of the bundled font stand about 0.66 em above the baseline and
// reach about 0.25 em below it (ק, ך, ן...). The cut runs through the middle.

const CAP = 0.66;
const DESCENT = 0.25;

export function halfGeometry(fontMm) {
  const top = 0.3 * fontMm; // margin above the letters
  const baseline = top + CAP * fontMm;
  const cutY = baseline - (CAP / 2) * fontMm;
  const windowBottom = baseline + DESCENT * fontMm + 0.5;
  const panelH = windowBottom + 0.35 * fontMm + 5; // room below for the strip's numbers
  return { pitch: 0.8 * fontMm, top, baseline, cutY, windowBottom, panelH };
}
