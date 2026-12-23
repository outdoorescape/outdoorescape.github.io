// Planning A4 pages for printed sheets. Everything prints on ISO A4,
// portrait: an A4 page has two halves, and a half takes one A5 or two A6s,
// so two A6s and an A5 share a page. A sheet turns 90° when that fits it to
// its place, and an A4 landscape sheet turns to print portrait too. Each
// sheet goes on the first page with room for it; a page stands where its
// first sheet stood.
//
// imposer() uses no outside names, so its source can be copied into the
// published pages, which print the same way (see gamepage.js).

export function imposer() {
  const PAGE = { page: "A4-portrait", w: 210, h: 297 };
  // Home printers can't print to the paper's edge: they keep a margin of a
  // few millimetres, and a page laid out to the full 297mm then spills a strip
  // onto the next sheet. So each A4 page prints a little smaller (SAFE_ZOOM),
  // centred, with SAFE_MARGIN above and below: about 6mm clear all round,
  // which fits a printer's own margins and still prints right to PDF.
  const SAFE_PAGE = "A4-safe";
  const SAFE_ZOOM = 0.94;
  const SAFE_MARGIN = 6;
  const HALF = PAGE.h / 2;
  const QUARTER = PAGE.w / 2;
  // Each sheet format (named page): how much of an A4 page it takes, and
  // whether it turns to fit.
  const FORMATS = {
    "A5-portrait": { size: "half", rotate: true },
    "A5-landscape": { size: "half", rotate: false },
    "A6-portrait": { size: "quarter", rotate: false },
    "A6-landscape": { size: "quarter", rotate: true },
    "A4-landscape": { size: "page", rotate: true },
  };

  // Between the halves, and down the middle of a half with A6s in it.
  function cutLines(halves) {
    if (halves[0] === "full") return [];
    const cuts = [{ x1: 0, y1: HALF, x2: PAGE.w, y2: HALF }];
    halves.forEach((h, i) => {
      if (h === 1 || h === 2) cuts.push({ x1: QUARTER, y1: i * HALF, x2: QUARTER, y2: (i + 1) * HALF });
    });
    return cuts;
  }

  /**
   * Plan the A4 pages for a run of sheets, given each sheet's named page.
   * Returns the pages ({ page, w, h, first, slots: [{ index, x, y, w, h, rotate }],
   * cuts: [{ x1, y1, x2, y2 }] }) and, for every sheet, its page or -1 when it
   * prints on its own (A4 portrait). rtl: fill each half from the right.
   * groups: one name per sheet; only sheets of a group share a page (the
   * players' cards never share paper with the answers).
   */
  function planImposition(formats, opts) {
    const rtl = !!(opts && opts.rtl);
    const groups = (opts && opts.groups) || [];
    const pages = [];
    // What each page holds: per half, "" (free), "a5", or the A6s in it (1 or 2).
    const halves = [];
    const pageOf = formats.map((format, index) => {
      const F = FORMATS[format];
      if (!F) return -1;
      const group = groups[index] || "";
      const newPage = () => {
        pages.push({ page: PAGE.page, w: PAGE.w, h: PAGE.h, first: index, group, slots: [], cuts: [] });
        halves.push(F.size === "page" ? ["full", "full"] : ["", ""]);
        return pages.length - 1;
      };
      if (F.size === "page") {
        const p = newPage();
        pages[p].slots.push({ index, x: 0, y: 0, w: PAGE.w, h: PAGE.h, rotate: F.rotate });
        return p;
      }
      // The first page with room: an A6 next to another A6 first, then a free half.
      let p = -1;
      let half = -1;
      if (F.size === "quarter") {
        for (let i = 0; i < pages.length && p < 0; i++) {
          if (pages[i].group !== group) continue;
          const h = halves[i].indexOf(1);
          if (h >= 0) [p, half] = [i, h];
        }
      }
      for (let i = 0; i < pages.length && p < 0; i++) {
        if (pages[i].group !== group) continue;
        const h = halves[i].indexOf("");
        if (h >= 0) [p, half] = [i, h];
      }
      if (p < 0) [p, half] = [newPage(), 0];
      const y = half * HALF;
      if (F.size === "half") {
        halves[p][half] = "a5";
        pages[p].slots.push({ index, x: 0, y, w: PAGE.w, h: HALF, rotate: F.rotate });
      } else {
        const n = halves[p][half] === 1 ? 1 : 0;
        halves[p][half] = n + 1;
        const col = rtl ? 1 - n : n;
        pages[p].slots.push({ index, x: col * QUARTER, y, w: QUARTER, h: HALF, rotate: F.rotate });
      }
      return p;
    });
    pages.forEach((page, i) => (page.cuts = cutLines(halves[i])));
    return { pages, pageOf };
  }

  /** A sheet's format from its size in CSS pixels (96 a inch), the nearest ISO size. */
  function formatOf(wPx, hPx) {
    const w = (wPx * 25.4) / 96;
    const h = (hPx * 25.4) / 96;
    const sizes = { A4: [210, 297], A5: [148, 210], A6: [105, 148] };
    let best = "A4-portrait";
    let off = Infinity;
    for (const name in sizes) {
      const [a, b] = sizes[name];
      for (const [fw, fh, o] of [[a, b, "portrait"], [b, a, "landscape"]]) {
        const d = Math.abs(fw - w) + Math.abs(fh - h);
        if (d < off) [best, off] = [`${name}-${o}`, d];
      }
    }
    return best;
  }

  const CSS =
    `@page{size:A4 portrait;margin:${SAFE_MARGIN}mm 0}` +
    ".ip,.one{break-after:page}.ip:last-child,.one:last-child{break-after:auto}" +
    `.ip,.one{zoom:${SAFE_ZOOM};width:210mm;margin:0 auto}` +
    ".ip{position:relative;height:296mm;overflow:hidden;background:#fff}" +
    ".ic{position:absolute;overflow:hidden;direction:ltr}.it{transform-origin:0 0;width:max-content}" +
    // contain:size: a card's own size, not its contents', counts when the
    // browser measures the page. Without it Chrome measured a card's cut mark
    // (an absolutely placed ✂) as making the page wider than A4, and shrank
    // the whole print to about 87%. Every card has its size set, so nothing moves.
    ".ip .sheet,.one .sheet{page:auto!important;box-shadow:none!important;margin:0!important;break-after:auto!important;contain:size}" +
    ".cut{position:absolute;border:0 dashed #444;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    ".cut.v{border-left-width:.4mm}.cut.h{border-top-width:.4mm}";

  /**
   * Sheets ({ html, w, h } in CSS pixels) as A4 pages: { html, css }. Small
   * and landscape sheets share and turn; A4 portrait sheets print as they are.
   */
  function imposedBody(sheets, rtl) {
    const groups = sheets.map((s) => (s.role || "puzzle") + (s.film ? ":film" : ""));
    const { pages, pageOf } = planImposition(sheets.map((s) => formatOf(s.w, s.h)), { rtl, groups });
    let html = "";
    sheets.forEach((s, i) => {
      const p = pageOf[i];
      if (p === -1) {
        html += `<div class="one">${s.html}</div>`;
        return;
      }
      const page = pages[p];
      if (page.first !== i) return;
      html += '<div class="ip">';
      for (const slot of page.slots) {
        const turn = slot.rotate ? ` style="transform:translateX(${slot.w}mm) rotate(90deg)"` : "";
        html += `<div class="ic" style="left:${slot.x}mm;top:${slot.y}mm;width:${slot.w}mm;height:${slot.h}mm"><div class="it"${turn}>${sheets[slot.index].html}</div></div>`;
      }
      for (const c of page.cuts) {
        const v = c.x1 === c.x2;
        html += `<div class="cut ${v ? "v" : "h"}" style="left:${c.x1}mm;top:${c.y1}mm;${v ? `height:${c.y2 - c.y1}mm` : `width:${c.x2 - c.x1}mm`}"></div>`;
      }
      html += "</div>";
    });
    return { html, css: CSS };
  }

  return { planImposition, formatOf, imposedBody, PAGE, FORMATS, SAFE_PAGE, SAFE_ZOOM, SAFE_MARGIN };
}
