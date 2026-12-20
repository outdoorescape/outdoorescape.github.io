// Small sheets on A4 paper: when printing, A5 and A6 sheets are gathered onto
// A4 pages (2 A5s or 4 A6s a page) with dashed lines where to cut, so a
// printer with A4 paper wastes none. Sheets keep their order within a size;
// an A4 page starts where its first sheet stood.
import { ref, watch } from "vue";

const KEY = "outdoorescape.impose.v1";

/** On by default; one choice for the whole studio. */
const store = typeof localStorage === "undefined" ? null : localStorage;
export const imposeOn = ref(store?.getItem(KEY) !== "off");
watch(imposeOn, (on) => store?.setItem(KEY, on ? "on" : "off"));

// How each small sheet (named page, see style.css) fills an A4 page.
export const LAYOUTS = {
  "A5-portrait": { page: "A4-landscape", cols: 2, rows: 1, w: 148.5, h: 210 },
  "A5-landscape": { page: "A4-portrait", cols: 1, rows: 2, w: 210, h: 148.5 },
  "A6-portrait": { page: "A4-portrait", cols: 2, rows: 2, w: 105, h: 148.5 },
  "A6-landscape": { page: "A4-landscape", cols: 2, rows: 2, w: 148.5, h: 105 },
};

export const A4 = { "A4-portrait": { w: 210, h: 297 }, "A4-landscape": { w: 297, h: 210 } };

/**
 * Plan the A4 pages for a run of sheets, given each sheet's named page.
 * Returns the pages ({ format, page, w, h, first, slots: [{ index, x, y }],
 * cuts: [{ x1, y1, x2, y2 }] }) and, for every sheet, its page or -1 when it
 * prints on its own. rtl: fill each row from the right (Hebrew sheets).
 */
export function planImposition(formats, { rtl = false } = {}) {
  const pages = [];
  const open = {}; // format → the page still taking sheets
  const pageOf = formats.map((format, index) => {
    const L = LAYOUTS[format];
    if (!L) return -1;
    let p = open[format];
    if (p === undefined || pages[p].slots.length === L.cols * L.rows) {
      const size = A4[L.page];
      pages.push({ format, page: L.page, w: size.w, h: size.h, first: index, slots: [], cuts: cutLines(L, size) });
      p = open[format] = pages.length - 1;
    }
    const n = pages[p].slots.length;
    const col = rtl ? L.cols - 1 - (n % L.cols) : n % L.cols;
    pages[p].slots.push({ index, x: col * L.w, y: Math.floor(n / L.cols) * L.h });
    return p;
  });
  return { pages, pageOf };
}

function cutLines(L, size) {
  const cuts = [];
  for (let c = 1; c < L.cols; c++) cuts.push({ x1: c * L.w, y1: 0, x2: c * L.w, y2: size.h });
  for (let r = 1; r < L.rows; r++) cuts.push({ x1: 0, y1: r * L.h, x2: size.w, y2: r * L.h });
  return cuts;
}

// --- Building A4 pages from the document's sheets ---------------------------

/** The sheets that will print, in order (not the preview's copies). */
export function printedSheets(root = document) {
  return [...root.querySelectorAll("section.sheet")].filter(
    (el) => el.getClientRects().length > 0 && !el.closest(".imposed-page, .impose-preview, .no-impose"),
  );
}

export function planFor(sheets) {
  const rtl = sheets.length > 0 && sheets[0].getAttribute("dir") === "rtl";
  return planImposition(
    sheets.map((el) => el.style.page),
    { rtl },
  );
}

/** One A4 page element holding a plan page's sheets; put(sheet, cell) places each. */
export function buildPage(p, sheets, put) {
  const page = document.createElement("section");
  page.className = "imposed-page";
  Object.assign(page.style, { width: `${p.w}mm`, height: `${p.h - 0.5}mm`, page: p.page });
  for (const slot of p.slots) {
    const cell = document.createElement("div");
    cell.className = "imposed-cell";
    Object.assign(cell.style, { left: `${slot.x}mm`, top: `${slot.y}mm` });
    put(sheets[slot.index], cell);
    page.append(cell);
  }
  for (const c of p.cuts) {
    const line = document.createElement("div");
    line.className = `imposed-cut ${c.x1 === c.x2 ? "v" : "h"}`;
    Object.assign(line.style, { left: `${c.x1}mm`, top: `${c.y1}mm` });
    line.innerHTML = '<span class="a">✂</span><span class="m">✂</span><span class="b">✂</span>';
    page.append(line);
  }
  return page;
}

// --- Rearranging the printed document ---------------------------------------
// The sheets themselves are moved (not copied, so their SVG ids and pictures
// keep working) into A4 pages just before printing, and put back afterwards.

let undo = null;

function arrange() {
  if (!imposeOn.value || undo) return;
  const sheets = printedSheets();
  const { pages } = planFor(sheets);
  if (!pages.length) return;
  const moved = [];
  const added = [];
  for (const p of pages) {
    const page = buildPage(p, sheets, (sheet, cell) => {
      const mark = document.createComment("imposed sheet");
      sheet.before(mark);
      moved.push({ sheet, mark });
      cell.append(sheet);
    });
    const firstMark = moved.find((m) => m.sheet === sheets[p.first]).mark;
    firstMark.before(page);
    added.push(page);
  }
  undo = () => {
    for (const { sheet, mark } of moved) mark.replaceWith(sheet);
    for (const page of added) page.remove();
    undo = null;
  };
}

function restore() {
  undo?.();
}

/** Once, at start-up: rearrange around every print (button or Ctrl+P). */
export function installImposition() {
  window.addEventListener("beforeprint", arrange);
  window.addEventListener("afterprint", restore);
}
