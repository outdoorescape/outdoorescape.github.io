// Printing on A4 paper: just before printing, A5, A6 and landscape sheets are
// gathered onto A4 portrait pages (planned in imposeCore.js) with dashed
// lines where to cut, and put back afterwards.
import { ref, watch } from "vue";
import { imposer } from "./imposeCore.js";

const KEY = "outdoorescape.impose.v1";

/** On by default; one choice for the whole studio. */
const store = typeof localStorage === "undefined" ? null : localStorage;
export const imposeOn = ref(store?.getItem(KEY) !== "off");
watch(imposeOn, (on) => store?.setItem(KEY, on ? "on" : "off"));

export const { planImposition, PAGE, FORMATS, SAFE_PAGE } = imposer();

// --- Building A4 pages from the document's sheets ---------------------------

/** The sheets that will print, in order (not the preview's copies). */
export function printedSheets(root = document) {
  return [...root.querySelectorAll("section.sheet")].filter(
    (el) => el.getClientRects().length > 0 && !el.closest(".imposed-page, .impose-preview, .pack-preview, .no-impose"),
  );
}

export function planFor(sheets) {
  const rtl = sheets.length > 0 && sheets[0].getAttribute("dir") === "rtl";
  // Where a print asks for it (an event's whole print, marked
  // data-impose-apart), answers and players' cards never share a page; a
  // single tool's puzzle and its answer do, to save paper.
  const apart = sheets.length > 0 && !!sheets[0].closest("[data-impose-apart]");
  // Sheets for transparency film go on their own pages, whatever else.
  const film = sheets.some((el) => el.dataset.film);
  const group = (el) => (apart ? el.dataset.role || "puzzle" : "") + (el.dataset.film ? ":film" : "");
  return planImposition(
    sheets.map((el) => el.style.page),
    { rtl, groups: apart || film ? sheets.map(group) : [] },
  );
}

/** A sheet's copy, for pictures of the print (its id dropped: no duplicates). */
export function copySheet(sheet) {
  const c = sheet.cloneNode(true);
  c.removeAttribute("id");
  return c;
}

/**
 * Every paper that will come out of the printer, in order: a sheet on its
 * own, or an A4 page gathering several (when imposition is on). Each knows
 * its sheets (indexes into `sheets`), its size in mm and how to build a copy.
 */
export function papersOf(sheets, impose = imposeOn.value) {
  const own = (sheet, i) => ({
    key: `s${i}`,
    imposed: false,
    n: 1,
    sheets: [i],
    w: parseFloat(sheet.style.width),
    h: parseFloat(sheet.style.height) + 0.5,
    build: () => copySheet(sheet),
  });
  if (!impose) return sheets.map(own);
  const { pages, pageOf } = planFor(sheets);
  const list = [];
  sheets.forEach((sheet, i) => {
    const p = pageOf[i];
    if (p === -1) list.push(own(sheet, i));
    else if (pages[p].first === i) {
      const page = pages[p];
      list.push({
        key: `p${i}`,
        imposed: true,
        n: page.slots.length,
        sheets: page.slots.map((s) => s.index),
        w: page.w,
        h: page.h,
        build: () => buildPage(page, sheets, (s, cell) => cell.append(copySheet(s))),
      });
    }
  });
  return list;
}

/** A change inside a picture of the print, which changes nothing that prints. */
export const inPreview = (node) => !!(node?.closest?.(".impose-preview, .pack-preview") || node?.parentElement?.closest(".impose-preview, .pack-preview"));

/** One A4 page element holding a plan page's sheets; put(sheet, cell) places each. */
export function buildPage(p, sheets, put) {
  const page = document.createElement("section");
  page.className = "imposed-page";
  // A millimetre short of the paper: rounding never pushes a sliver onto a page of its own.
  Object.assign(page.style, { width: `${p.w}mm`, height: `${p.h - 1}mm`, page: p.page });
  for (const slot of p.slots) {
    const cell = document.createElement("div");
    cell.className = "imposed-cell";
    Object.assign(cell.style, { left: `${slot.x}mm`, top: `${slot.y}mm`, width: `${slot.w}mm`, height: `${slot.h}mm` });
    // A turned sheet: a quarter turn clockwise about its top-left corner, then
    // moved back into its place (its height becomes the place's width).
    if (slot.rotate) cell.classList.add("turned");
    const inner = document.createElement("div");
    inner.className = "imposed-turn";
    if (slot.rotate) inner.style.transform = `translateX(${slot.w}mm) rotate(90deg)`;
    cell.append(inner);
    put(sheets[slot.index], inner);
    page.append(cell);
  }
  for (const c of p.cuts) {
    const line = document.createElement("div");
    const v = c.x1 === c.x2;
    line.className = `imposed-cut ${v ? "v" : "h"}`;
    // Only as long as the plan says: down the middle of a half with A6s in
    // it, not on through an A5 in the other half.
    Object.assign(line.style, { left: `${c.x1}mm`, top: `${c.y1}mm`, [v ? "height" : "width"]: `${v ? c.y2 - c.y1 : c.x2 - c.x1}mm` });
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
  if (!sheets.length) return;
  const { pages, pageOf } = planFor(sheets);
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
  // Next to the sheets, a block with nothing left to print (its sheets went
  // onto A4 pages earlier on, or it had none) would still cost a blank page:
  // hide it while printing.
  const placed = [...added, ...sheets.filter((_, i) => pageOf[i] === -1)];
  const hidden = [];
  const around = pages.length ? commonAncestor(placed.map((x) => x.parentElement)) : null;
  for (const el of around ? around.children : []) {
    if (placed.some((x) => el === x || el.contains(x))) continue;
    hidden.push([el, el.style.display]);
    el.style.display = "none";
  }
  // The last thing printed asks for no page break after it: a break there
  // would print an empty page.
  const last = placed.reduce((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? b : a));
  const lastBreak = last.style.breakAfter;
  last.style.breakAfter = "auto";
  // Every A4 page keeps clear of the paper's edge (see .print-safe in style.css).
  const alone = sheets.filter((s, i) => pageOf[i] === -1 && s.style.page === PAGE.page);
  for (const el of [...added, ...alone]) {
    el.classList.add("print-safe");
    el.style.page = SAFE_PAGE;
  }
  undo = () => {
    for (const el of alone) {
      el.classList.remove("print-safe");
      el.style.page = PAGE.page;
    }
    last.style.breakAfter = lastBreak;
    for (const [el, display] of hidden) el.style.display = display;
    for (const { sheet, mark } of moved) mark.replaceWith(sheet);
    for (const page of added) page.remove();
    undo = null;
  };
}

/** The innermost element holding all of these. */
function commonAncestor(els) {
  let common = els[0] || null;
  for (const el of els.slice(1)) while (common && !common.contains(el)) common = common.parentElement;
  return common;
}

function restore() {
  undo?.();
}

/** Once, at start-up: rearrange around every print (button or Ctrl+P). */
export function installImposition() {
  window.addEventListener("beforeprint", arrange);
  window.addEventListener("afterprint", restore);
}
