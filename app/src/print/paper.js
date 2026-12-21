// Paper sizes and print helpers shared by every tool. All lengths in mm.
import { watchEffect } from "vue";

export const PT_TO_MM = 0.3528;

// Margins keep content clear of what printers can't reach; `mark` is the
// size of the + registration marks in the corners of the safe frame.
export const PAPER = {
  A4: { w: 210, h: 297, marginX: 16, marginY: 14, mark: 6, titlePt: 18, maxPt: 15 },
  A5: { w: 148, h: 210, marginX: 11, marginY: 10, mark: 5, titlePt: 14, maxPt: 12 },
  A6: { w: 105, h: 148, marginX: 7, marginY: 7, mark: 4, titlePt: 10, maxPt: 9 },
};

/**
 * Page and safe-frame geometry for a paper size and orientation.
 * frameW/frameH: the area inside the margins (where PrintSheet's frame sits).
 */
export function sheetGeometry(paper, landscape = false) {
  const p = PAPER[paper] || PAPER.A4;
  const w = landscape ? p.h : p.w;
  const h = landscape ? p.w : p.h;
  const marginX = landscape ? p.marginY : p.marginX;
  const marginY = landscape ? p.marginX : p.marginY;
  return { ...p, paper, landscape, w, h, marginX, marginY, frameW: w - 2 * marginX, frameH: h - 2 * marginY };
}

/** Keep the printer's page size in step with a tool's paper setting. */
export function usePageSize(getPaper, getLandscape = () => false) {
  watchEffect(() => {
    const tag = document.getElementById("page-size-style");
    const paper = PAPER[getPaper()] ? getPaper() : "A4";
    if (tag) tag.textContent = `@page { size: ${paper} ${getLandscape() ? "landscape" : "portrait"}; margin: 0; }`;
  });
}

export const mm = (v) => `${(+v).toFixed(2)}mm`;
