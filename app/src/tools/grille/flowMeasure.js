// Browser-only: fit flowing text to the page and measure where every letter
// ended up, in mm relative to the text block.
import { flowLayoutFromBoxes, MIN_PT } from "./grille.js";

const MARK = /\p{M}/u; // combining marks (niqqud) have no box of their own

function pxPerMm(el, widthMm) {
  return el.getBoundingClientRect().width / widthMm;
}

/** Largest font size (in 0.25pt steps) whose text height fits maxHeightMm. */
export function fitFontSize(el, { widthMm, maxHeightMm, maxPt, fixedPt }) {
  const scale = pxPerMm(el, widthMm);
  const heightAt = (pt) => {
    el.style.fontSize = `${pt}pt`;
    return el.getBoundingClientRect().height / scale;
  };
  if (fixedPt) return fixedPt;
  if (heightAt(maxPt) <= maxHeightMm) return maxPt;
  let lo = MIN_PT * 4; // in quarter points
  let hi = maxPt * 4;
  if (heightAt(lo / 4) > maxHeightMm) return MIN_PT;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (heightAt(mid / 4) <= maxHeightMm) lo = mid;
    else hi = mid;
  }
  return lo / 4;
}

/** Box of every visible character, in reading order. */
export function measureBoxes(el, widthMm) {
  const origin = el.getBoundingClientRect();
  const scale = origin.width / widthMm;
  const range = document.createRange();
  const boxes = [];
  el.querySelectorAll("p").forEach((p, pIdx) => {
    const node = p.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    let offset = 0;
    for (const char of node.data) {
      const len = char.length;
      if (!/\s/.test(char) && !MARK.test(char)) {
        range.setStart(node, offset);
        range.setEnd(node, offset + len);
        const r = [...range.getClientRects()].find((rect) => rect.width > 0);
        if (r) {
          boxes.push({
            char,
            pIdx,
            x: (r.left - origin.left) / scale,
            y: (r.top - origin.top) / scale,
            w: r.width / scale,
            h: r.height / scale,
          });
        }
      }
      offset += len;
    }
  });
  return boxes;
}

/** Fit, then measure. Returns a layout like gridLayout's, plus fontPt. */
export function measureFlow(el, prep) {
  const { geo, fixedPt } = prep;
  const fontPt = fitFontSize(el, { widthMm: geo.gridW, maxHeightMm: geo.gridH, maxPt: geo.maxPt, fixedPt });
  el.style.fontSize = `${fontPt}pt`;
  const height = el.getBoundingClientRect().height / pxPerMm(el, geo.gridW);
  const boxes = measureBoxes(el, geo.gridW);
  return flowLayoutFromBoxes(boxes, { fontPt, width: geo.gridW, height, maxHeight: geo.gridH, rtl: prep.rtl });
}
