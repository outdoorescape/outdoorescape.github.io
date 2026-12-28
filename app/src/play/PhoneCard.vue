<script setup>
// A challenge laid out for the phone's screen (made in the studio by
// tools/phoneCards.js): { d: "rtl"|"ltr", b: blocks }, where a block is
//   { h }        a heading
//   { p, b? }    a paragraph (b: bold)
//   { t: { h, r } }   a table: its head and rows (scrolls sideways if wide)
//   { q: [{ n, pg?, x, f? }], first? }   questions, each with boxes for its
//                answer (f: letters per word; first: the first box marked)
//   { m: [{ n, a, b }] }   matches: two teams, a box for each one's goals
//   { fill, f, ltr? }      a label with boxes to fill
//   { c, ltr? }  a code or cipher text: large, its spaces and lines kept
//   { l: [text] }          a list (bullets)
//   { hr: 1 }    a dividing line (between cards that print apart)
//   { g: rows, ... }  a grid: rows of cells, each one of
//                null  no square (a gap)       "#"  a black square
//                "?"   a box to type in; "?12" with a small 12 in its corner;
//                "?12*3" or "?*3" shaded, a small 3 in the other corner; "?*" shaded
//                ""    an empty square         any other text: printed in it
//     tap: "mark" | "fill" | "tick"  tapping a square (not a box) marks it:
//                highlights it / fills it black, then ✗ / ✗, then ✓
//     top: [..]  a heading over each column ("\n" stacks, as nonogram clues)
//     side: [..] a heading before each row      vt: 1  the top ones upright
//     box: [h, w]  thicker lines around each h×w block (a sudoku)
//     w: ["..."]  walls (a maze): a string a row, a hex digit a square,
//                the sum of its walls: 1 top, 2 right, 4 bottom, 8 left
//     num: 1     the boxes take numbers (whole numbers; no moving on)
//     center: 1  rows of different lengths, centred (a pyramid)
//     ltr: 1     the rows are left to right even in a right-to-left card
//   { fig: { html, w, h }, alt? }  a drawing from the printed page (a board,
//                a picture…), in a locked-down frame of its own, as wide as fits
// What's typed in the boxes stays on this phone, for this station.
import { onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { figureDoc } from "./sheets.js";

const props = defineProps({
  card: { type: Object, required: true },
  store: { type: String, default: "" }, // where the boxes are kept (localStorage)
  css: { type: String, default: "" }, // the printed pages' styles, for the drawings
});

const typed = reactive(load());
function load() {
  try {
    return (props.store && JSON.parse(localStorage.getItem(props.store))) || {};
  } catch {
    return {};
  }
}
watch(typed, () => {
  if (!props.store) return;
  try {
    localStorage.setItem(props.store, JSON.stringify(typed));
  } catch {
    // full: the boxes just aren't kept
  }
});

// One letter a box; typing moves on to the next box.
function input(e, key) {
  const v = [...e.target.value].pop() || "";
  typed[key] = v.toLocaleUpperCase();
  e.target.value = typed[key];
  if (v) {
    const all = [...e.target.closest(".phone-card").querySelectorAll("input.box")];
    all[all.indexOf(e.target) + 1]?.focus();
  }
}
function back(e, key) {
  if (e.key !== "Backspace" || typed[key]) return;
  const all = [...e.target.closest(".phone-card").querySelectorAll("input.box")];
  all[all.indexOf(e.target) - 1]?.focus();
}
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Grids: a number box keeps all it's given and stays; a tap cycles a mark.
function numInput(e, key) {
  typed[key] = e.target.value.trim();
}
const MARKS = { mark: 1, fill: 2, tick: 2 };
function tap(blk, i, r, c) {
  if (!blk.tap) return;
  const key = `${i}.m.${r}.${c}`;
  const next = ((typed[key] || 0) + 1) % (MARKS[blk.tap] + 1);
  if (next) typed[key] = next;
  else delete typed[key];
}
const markOf = (i, r, c) => typed[`${i}.m.${r}.${c}`] || 0;
const kind = (v) => (v == null ? "gap" : v === "#" ? "black" : v[0] === "?" ? "box" : "text");
// A box's corner numbers: "?12*3" → { n: "12", k: true, m: "3" }.
function boxOf(v) {
  const [n, m] = v.slice(1).split("*");
  return { n, k: m != null, m: m || "" };
}
const cols = (blk) => Math.max(...blk.g.map((row) => row.length));
const WALLS = [
  [1, "wt"],
  [2, "wr"],
  [4, "wb"],
  [8, "wl"],
];
function lineClass(blk, r, c) {
  if (blk.w) {
    const bits = parseInt(blk.w[r]?.[c] || "0", 16);
    return WALLS.filter(([b]) => bits & b).map(([, k]) => k);
  }
  if (!blk.box) return null;
  const [h, w] = blk.box;
  return { bh: (r + 1) % h === 0 && r + 1 < blk.g.length, bw: (c + 1) % w === 0 && c + 1 < cols(blk) };
}

// The squares' size: as large as fits the card's width (but not huge).
const root = ref(null);
const cell = ref(34);
let ro = null;
const width = ref(320); // the card's inside width, for the drawings' height
// A drawing at most its printed size, shrunk to the card's width; the frame
// runs no scripts, so its scale is set here.
const figFit = (fig) => Math.round(Math.min(1, width.value / Math.max(1, fig.w)) * 1000) / 1000;
const figHeight = (fig) => Math.ceil(fig.h * figFit(fig));
function fit() {
  const el = root.value;
  if (!el) return;
  const cs = getComputedStyle(el);
  width.value = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const wraps = el.querySelectorAll(".grid-wrap");
  wraps.forEach((w) => {
    const blk = props.card.b[+w.dataset.i];
    const side = w.querySelector(".side")?.offsetWidth || 0;
    const n = cols(blk);
    const size = Math.floor((w.clientWidth - side - 10) / n) - 1;
    w.style.setProperty("--cell", `${Math.max(22, Math.min(44, size))}px`);
  });
}
onMounted(() => {
  fit();
  ro = new ResizeObserver(fit);
  if (root.value) ro.observe(root.value);
});
onBeforeUnmount(() => ro?.disconnect());
</script>

<template>
  <div ref="root" class="phone-card" :dir="card.d">
    <template v-for="(blk, i) in card.b" :key="i">
      <h3 v-if="blk.h != null">{{ blk.h }}</h3>
      <p v-else-if="blk.p != null" :class="{ strong: blk.b }">{{ blk.p }}</p>
      <div v-else-if="blk.t" class="table-wrap">
        <table>
          <thead>
            <tr><th v-for="(c, k) in blk.t.h" :key="k">{{ c }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="(row, r) in blk.t.r" :key="r">
              <td v-for="(c, k) in row" :key="k" :class="{ name: k === 0 }">{{ c }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ol v-else-if="blk.q" class="qs">
        <li v-for="q in blk.q" :key="q.n">
          <p><span class="n">{{ q.n }}.</span> <span v-if="q.pg" class="pg">{{ q.pg }}</span> {{ q.x }}</p>
          <p v-if="q.f" class="boxes">
            <span v-for="(len, w) in q.f" :key="w" class="word">
              <input
                v-for="k in range(len)"
                :key="k"
                class="box"
                :class="{ first: blk.first && w === 0 && k === 0 }"
                :value="typed[`${i}.${q.n}.${w}.${k}`] || ''"
                maxlength="2"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                :aria-label="`${q.n}`"
                @input="input($event, `${i}.${q.n}.${w}.${k}`)"
                @keydown="back($event, `${i}.${q.n}.${w}.${k}`)"
              />
            </span>
          </p>
        </li>
      </ol>
      <ol v-else-if="blk.m" class="matches">
        <li v-for="m in blk.m" :key="m.n">
          <span class="n">{{ m.n }}.</span>
          <span class="team">{{ m.a }}</span>
          <input class="box goal" inputmode="numeric" maxlength="2" :value="typed[`${i}.${m.n}.a`] || ''" :aria-label="m.a" @input="input($event, `${i}.${m.n}.a`)" @keydown="back($event, `${i}.${m.n}.a`)" />
          <span>–</span>
          <input class="box goal" inputmode="numeric" maxlength="2" :value="typed[`${i}.${m.n}.b`] || ''" :aria-label="m.b" @input="input($event, `${i}.${m.n}.b`)" @keydown="back($event, `${i}.${m.n}.b`)" />
          <span class="team">{{ m.b }}</span>
        </li>
      </ol>
      <p v-else-if="blk.c != null" class="code" :dir="blk.ltr ? 'ltr' : null">{{ blk.c }}</p>
      <ul v-else-if="blk.l" class="list">
        <li v-for="(x, k) in blk.l" :key="k">{{ x }}</li>
      </ul>
      <hr v-else-if="blk.hr" />
      <iframe
        v-else-if="blk.fig"
        class="fig"
        :srcdoc="figureDoc(blk.fig, css, card.d, figFit(blk.fig))"
        sandbox="allow-same-origin"
        referrerpolicy="no-referrer"
        :title="blk.alt || ''"
        :style="{ height: `${figHeight(blk.fig)}px` }"
      />
      <div v-else-if="blk.g" class="grid-wrap" :data-i="i" :dir="blk.ltr ? 'ltr' : null">
        <div v-if="blk.center" class="grid centred">
          <div v-for="(row, r) in blk.g" :key="r" class="grow">
            <template v-for="(v, c) in row" :key="c">
              <input
                v-if="kind(v) === 'box'"
                class="box sq"
                :class="{ key: boxOf(v).k }"
                :inputmode="blk.num ? 'numeric' : null"
                :value="typed[`${i}.${r}.${c}`] || ''"
                autocomplete="off"
                :aria-label="`${r + 1}·${c + 1}`"
                @input="blk.num ? numInput($event, `${i}.${r}.${c}`) : input($event, `${i}.${r}.${c}`)"
                @keydown="blk.num ? null : back($event, `${i}.${r}.${c}`)"
              />
              <span v-else :class="['sq', kind(v)]">{{ kind(v) === "text" ? v : "" }}</span>
            </template>
          </div>
        </div>
        <div v-else class="grid" :style="{ gridTemplateColumns: `${blk.side ? 'max-content ' : ''}repeat(${cols(blk)}, var(--cell))` }">
          <template v-if="blk.top">
            <span v-if="blk.side" class="corner"></span>
            <span v-for="(h, c) in blk.top" :key="'t' + c" class="top" :class="{ vt: blk.vt }">{{ h }}</span>
          </template>
          <template v-for="(row, r) in blk.g" :key="r">
            <span v-if="blk.side" class="side">{{ blk.side[r] }}</span>
            <template v-for="c in range(cols(blk))" :key="c">
              <span v-if="kind(row[c]) === 'box'" class="sq boxsq" :class="[lineClass(blk, r, c), { key: boxOf(row[c]).k }]">
                <small v-if="boxOf(row[c]).n" class="clue-n">{{ boxOf(row[c]).n }}</small>
                <small v-if="boxOf(row[c]).m" class="clue-n other">{{ boxOf(row[c]).m }}</small>
                <input
                  class="box"
                  :inputmode="blk.num ? 'numeric' : null"
                  :value="typed[`${i}.${r}.${c}`] || ''"
                  :maxlength="blk.num ? 4 : 2"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck="false"
                  :aria-label="`${r + 1}·${c + 1}`"
                  @input="blk.num ? numInput($event, `${i}.${r}.${c}`) : input($event, `${i}.${r}.${c}`)"
                  @keydown="blk.num ? null : back($event, `${i}.${r}.${c}`)"
                />
              </span>
              <span
                v-else
                class="sq"
                :class="[kind(row[c]), lineClass(blk, r, c), blk.tap ? 'tappable ' + blk.tap : '', markOf(i, r, c) ? 'm' + markOf(i, r, c) : '']"
                :role="blk.tap && kind(row[c]) !== 'black' && kind(row[c]) !== 'gap' ? 'button' : null"
                @click="kind(row[c]) === 'text' || row[c] === '' ? tap(blk, i, r, c) : null"
              >{{ kind(row[c]) === "text" ? row[c] : "" }}</span>
            </template>
          </template>
        </div>
      </div>
      <div v-else-if="blk.fill != null" class="fill">
        <p class="strong">{{ blk.fill }}</p>
        <p class="boxes" :dir="blk.ltr ? 'ltr' : null">
          <span v-for="(len, w) in blk.f" :key="w" class="word">
            <input
              v-for="k in range(len)"
              :key="k"
              class="box big"
              :value="typed[`${i}.${w}.${k}`] || ''"
              maxlength="2"
              autocomplete="off"
              spellcheck="false"
              :aria-label="blk.fill"
              @input="input($event, `${i}.${w}.${k}`)"
              @keydown="back($event, `${i}.${w}.${k}`)"
            />
          </span>
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.phone-card {
  margin: 10px 0;
  padding: 14px;
  border-radius: 12px;
  background: var(--soft, rgb(0 0 0 / 0.04));
  font-size: 17px;
  line-height: 1.5;
}
@media (max-width: 480px) {
  .phone-card {
    padding: 10px;
    margin-inline: -4px;
  }
}
h3 {
  margin: 0 0 8px;
  font-size: 20px;
}
p {
  margin: 0 0 10px;
  white-space: pre-line; /* a line break in the text stays one */
}
.strong {
  font-weight: 700;
}
.table-wrap {
  overflow-x: auto;
  margin: 0 0 12px;
}
table {
  border-collapse: collapse;
  font-size: 16px;
  min-width: 100%;
}
th,
td {
  padding: 6px 8px;
  border-bottom: 1px solid rgb(0 0 0 / 0.15);
  text-align: center;
  white-space: nowrap;
}
th {
  font-size: 13px;
  font-weight: 600;
  opacity: 0.8;
}
td.name {
  text-align: start;
  font-weight: 700;
}
.qs,
.matches {
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
}
.qs li {
  margin-bottom: 12px;
}
.qs p {
  margin: 0 0 4px;
}
.n {
  font-weight: 700;
}
.pg {
  opacity: 0.7;
  font-size: 14px;
}
.boxes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.word {
  display: inline-flex;
  gap: 3px;
}
.box {
  width: 30px;
  height: 36px;
  padding: 0;
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  border: 1.5px solid rgb(0 0 0 / 0.35);
  border-radius: 6px;
  background: #fff;
  color: #111;
}
.box.first {
  border-color: var(--accent, #c2410c);
  border-width: 2.5px;
  background: #fff7ed;
}
.box.big {
  width: 36px;
  height: 42px;
  font-size: 20px;
}
.matches li {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.team {
  font-weight: 700;
}
.goal {
  width: 40px;
}
.fill {
  margin-bottom: 8px;
}
.code {
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff;
  font-family: ui-monospace, Menlo, Consolas, monospace;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.06em;
  white-space: pre-wrap;
  word-break: break-word;
}
.list {
  margin: 0 0 12px;
  padding-inline-start: 22px;
}
.list li {
  margin-bottom: 4px;
}
.fig {
  display: block;
  width: 100%;
  border: 0;
  margin: 0 0 12px;
  background: transparent;
}
hr {
  border: 0;
  border-top: 1.5px dashed rgb(0 0 0 / 0.2);
  margin: 14px 0;
}
.grid-wrap {
  --cell: 34px;
  overflow-x: auto;
  margin: 0 0 12px;
  padding: 3px; /* the squares' outlines and walls stay inside the scroll */
}
.grid {
  display: grid;
  gap: 1px;
  justify-content: center;
  width: max-content;
  min-width: 100%;
}
.grid.centred {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.grow {
  display: flex;
  gap: 4px;
}
.sq {
  box-sizing: border-box;
  width: var(--cell);
  height: var(--cell);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: calc(var(--cell) * 0.5);
  line-height: 1;
  background: #fff;
  color: #111;
  outline: 1px solid rgb(0 0 0 / 0.3);
  user-select: none;
}
.grid.centred .sq {
  width: 52px;
  height: 40px;
  border-radius: 6px;
  outline-color: rgb(0 0 0 / 0.4);
}
.grid.centred input.sq {
  font-size: 18px;
  border: 1.5px solid rgb(0 0 0 / 0.35);
  outline: 0;
  text-align: center;
}
.sq.gap {
  background: none;
  outline: 0;
}
.sq.black {
  background: #222;
}
.sq.bw {
  border-inline-end: 3px solid #222;
}
.sq.bh {
  border-bottom: 3px solid #222;
}
.sq.wt {
  border-top: 3px solid #222;
}
.sq.wr {
  border-right: 3px solid #222;
}
.sq.wb {
  border-bottom: 3px solid #222;
}
.sq.wl {
  border-left: 3px solid #222;
}
.sq.tappable {
  cursor: pointer;
}
.sq.mark.m1 {
  background: #fde68a;
}
.sq.fill.m1 {
  background: #222;
  color: #fff;
}
.sq.fill.m2::after,
.sq.tick.m1::after {
  content: "✗";
  color: #b91c1c;
}
.sq.tick.m2::after {
  content: "✓";
  color: #15803d;
}
.sq.fill.m2::after,
.sq.tick::after {
  font-size: calc(var(--cell) * 0.6);
}
.boxsq {
  position: relative;
  padding: 0;
}
.boxsq .box {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
  font-size: calc(var(--cell) * 0.5);
}
.boxsq.key .box,
.grid.centred .box.key {
  background: #fde68a;
}
.grid.centred .box.key {
  border: 2.5px solid var(--accent, #c2410c);
}
.clue-n.other {
  inset-inline-start: auto;
  inset-inline-end: 2px;
  color: var(--accent, #c2410c);
  font-weight: 800;
}
.clue-n {
  position: absolute;
  inset-inline-start: 2px;
  top: 1px;
  font-size: calc(var(--cell) * 0.27);
  font-weight: 600;
  pointer-events: none;
}
.top,
.side,
.corner {
  font-size: 13px;
  font-weight: 700;
  color: inherit;
}
.top {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  text-align: center;
  white-space: pre-line;
  line-height: 1.15;
  padding-bottom: 3px;
  width: var(--cell);
}
.top.vt {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  align-items: center;
  justify-content: flex-start;
  padding: 3px 0;
  white-space: nowrap;
}
.side {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-inline-end: 6px;
  white-space: nowrap;
}
/* A grid wider than the phone scrolls sideways; its row clues stay in view. */
.side,
.corner {
  position: sticky;
  inset-inline-start: -3px;
  z-index: 1;
  background: color-mix(in srgb, #000 4%, var(--bg-canvas, #faf7f2));
}
</style>
