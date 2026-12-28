<script setup>
// A pentomino silhouette to fill on the screen: the outline with its marks,
// and the pieces, each with its digit, below it. Drag a piece into the shape
// (it snaps to the squares when it fits); tap the chosen piece again, or the
// button, to turn it; flip it over with the other. With keys: Tab to a piece,
// arrows move it a square, R turns, F flips. Pieces stay where they were left
// on this device (store).
import { computed, reactive, ref, watch } from "vue";
import { COLOURS, ORIENT, flatPiece, norm } from "../tools/pentomino/pieces.js";

const props = defineProps({
  // { c: the outline's squares [[r, c]], m: marks [[r, c, n]], p: pieces [[name, digit]] }
  puzzle: { type: Object, required: true },
  words: { type: Object, required: true },
  store: { type: String, default: "" },
});

const k = (r, c) => `${r},${c}`;
const cells = props.puzzle.c;
const rows = Math.max(...cells.map(([r]) => r)) + 1;
const cols = Math.max(...cells.map(([, c]) => c)) + 1;
const board = new Set(cells.map(([r, c]) => k(r, c)));
const GAP = 0.6;
const W = Math.max(cols, 9) + 1; // the drawing's width in squares
const BX = (W - cols) / 2;
const BY = 0.5;
const TY = BY + rows + 1; // where the tray starts

const sizeOf = (shape) => [Math.max(...shape.map(([r]) => r)) + 1, Math.max(...shape.map(([, c]) => c)) + 1];

// Each piece's place in the tray, laid flat, in rows.
const homes = (() => {
  const out = [];
  let x = 0.5;
  let y = TY;
  let rowH = 0;
  for (const [name] of props.puzzle.p) {
    const [h, w] = sizeOf(flatPiece(name));
    if (x > 0.5 && x + w > W - 0.5) {
      x = 0.5;
      y += rowH + GAP;
      rowH = 0;
    }
    out.push({ x, y });
    x += w + GAP;
    rowH = Math.max(rowH, h);
  }
  return { at: out, bottom: y + rowH + 0.5 };
})();
const H = Math.max(homes.bottom, TY + 3.5);

const fresh = () => props.puzzle.p.map(([name, digit], i) => ({ name, digit, shape: flatPiece(name), x: homes.at[i].x, y: homes.at[i].y, on: false }));
function load() {
  try {
    const saved = props.store && JSON.parse(localStorage.getItem(props.store) || "null");
    if (Array.isArray(saved) && saved.length === props.puzzle.p.length) {
      return fresh().map((p, i) => {
        const s = saved[i];
        const ok = s && Array.isArray(s.shape) && ORIENT[p.name].some((o) => JSON.stringify(o) === JSON.stringify(s.shape));
        return ok ? { ...p, shape: s.shape, x: +s.x, y: +s.y, on: !!s.on } : p;
      });
    }
  } catch {
    // a broken save: start afresh
  }
  return fresh();
}
const pieces = reactive(load());
const chosen = ref(-1);
// The chosen piece on top.
const order = computed(() => pieces.map((_, i) => i).sort((a, b) => (a === chosen.value) - (b === chosen.value)));

watch(
  pieces,
  () => {
    if (!props.store) return;
    try {
      localStorage.setItem(props.store, JSON.stringify(pieces.map(({ shape, x, y, on }) => ({ shape, x, y, on }))));
    } catch {
      // storage full: the board still plays
    }
  },
  { deep: true },
);

// Squares the other pieces on the board take.
function takenBy(except) {
  const out = new Set();
  pieces.forEach((p, i) => {
    if (i === except || !p.on) return;
    for (const [r, c] of p.shape) out.add(k(Math.round(p.y - BY) + r, Math.round(p.x - BX) + c));
  });
  return out;
}
/** Put piece i on the board where it is, if it fits there; otherwise false. */
function snap(i) {
  const p = pieces[i];
  const r0 = Math.round(p.y - BY);
  const c0 = Math.round(p.x - BX);
  const taken = takenBy(i);
  const fits = p.shape.every(([r, c]) => board.has(k(r0 + r, c0 + c)) && !taken.has(k(r0 + r, c0 + c)));
  if (!fits) return false;
  p.x = BX + c0;
  p.y = BY + r0;
  p.on = true;
  return true;
}
function home(i) {
  const p = pieces[i];
  p.on = false;
  p.x = homes.at[i].x;
  p.y = homes.at[i].y;
}
// Dropped: onto the board if it fits, left in the tray where it was let go,
// else back to its place.
function drop(i) {
  if (snap(i)) return;
  const p = pieces[i];
  const [h, w] = sizeOf(p.shape);
  p.on = false;
  if (p.y >= TY - 0.5) {
    p.x = Math.min(Math.max(0, p.x), W - w);
    p.y = Math.min(Math.max(TY - 0.5, p.y), H - h);
  } else home(i);
}
function reshape(i, turn) {
  const p = pieces[i];
  const [h, w] = sizeOf(p.shape);
  // Turn or flip about the piece's middle, then fit it again.
  const cy = p.y + h / 2;
  const cx = p.x + w / 2;
  p.shape = norm(p.shape.map(([r, c]) => (turn ? [c, -r] : [r, -c])));
  const [h2, w2] = sizeOf(p.shape);
  p.x = cx - w2 / 2;
  p.y = cy - h2 / 2;
  if (p.on) {
    p.on = false;
    if (!snap(i)) home(i);
  } else drop(i);
}
const turn = () => chosen.value >= 0 && reshape(chosen.value, true);
const flip = () => chosen.value >= 0 && reshape(chosen.value, false);
function again() {
  pieces.splice(0, pieces.length, ...fresh());
  chosen.value = -1;
}

const full = computed(() => {
  const taken = takenBy(-1);
  return cells.every(([r, c]) => taken.has(k(r, c)));
});

// Dragging, with the mouse or a finger, in the drawing's squares.
const svg = ref(null);
let drag = null;
function point(e) {
  const m = svg.value.getScreenCTM().inverse();
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  return [pt.x, pt.y];
}
function down(e, i) {
  e.preventDefault();
  svg.value.setPointerCapture(e.pointerId);
  const [x, y] = point(e);
  drag = { i, dx: x - pieces[i].x, dy: y - pieces[i].y, x0: x, y0: y, moved: false, was: chosen.value === i };
  chosen.value = i;
  pieces[i].on = false;
}
// A finger on a piece moves the piece; anywhere else it scrolls the page.
function guard(e) {
  if (e.target.closest?.(".piece")) e.preventDefault();
}
function move(e) {
  if (!drag) return;
  const [x, y] = point(e);
  if (Math.hypot(x - drag.x0, y - drag.y0) > 0.2) drag.moved = true;
  if (!drag.moved) return;
  pieces[drag.i].x = x - drag.dx;
  pieces[drag.i].y = y - drag.dy;
}
function up() {
  if (!drag) return;
  const { i, moved, was } = drag;
  drag = null;
  if (!moved) {
    // A tap: back where it was; on the chosen piece, it turns.
    if (!snap(i)) drop(i);
    if (was) reshape(i, true);
    return;
  }
  drop(i);
}
function key(e, i) {
  const p = pieces[i];
  const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (steps[e.key]) {
    e.preventDefault();
    chosen.value = i;
    p.on = false;
    p.x += steps[e.key][0];
    p.y += steps[e.key][1];
    if (!snap(i)) {
      const [h, w] = sizeOf(p.shape);
      p.x = Math.min(Math.max(0, p.x), W - w);
      p.y = Math.min(Math.max(0, p.y), H - h);
    }
  } else if (e.key === "r" || e.key === "R") {
    chosen.value = i;
    reshape(i, true);
  } else if (e.key === "f" || e.key === "F") {
    chosen.value = i;
    reshape(i, false);
  }
}

// A piece's outline: the sides of its squares that face no other square of it.
function edgesOf(shape) {
  const set = new Set(shape.map(([r, c]) => k(r, c)));
  const out = [];
  for (const [r, c] of shape) {
    if (!set.has(k(r - 1, c))) out.push(`M${c} ${r}h1`);
    if (!set.has(k(r + 1, c))) out.push(`M${c} ${r + 1}h1`);
    if (!set.has(k(r, c - 1))) out.push(`M${c} ${r}v1`);
    if (!set.has(k(r, c + 1))) out.push(`M${c + 1} ${r}v1`);
  }
  return out.join("");
}
const outline = edgesOf(cells);
// The digit on the square nearest the piece's middle, but not under a mark
// when the piece lies on the board.
const marked = new Set(props.puzzle.m.map(([r, c]) => k(r, c)));
function digitAt(i) {
  const p = pieces[i];
  const shape = p.shape;
  const free = p.on ? shape.filter(([r, c]) => !marked.has(k(Math.round(p.y - BY) + r, Math.round(p.x - BX) + c))) : shape;
  const mr = shape.reduce((a, [r]) => a + r, 0) / 5;
  const mc = shape.reduce((a, [, c]) => a + c, 0) / 5;
  return (free.length ? free : shape).slice().sort((a, b) => Math.hypot(a[0] - mr, a[1] - mc) - Math.hypot(b[0] - mr, b[1] - mc))[0];
}
</script>

<template>
  <div class="pento-view">
    <p class="pento-rules">{{ words.rules }}</p>
    <svg
      ref="svg"
      class="pento-board"
      :viewBox="`0 0 ${W} ${H}`"
      role="application"
      :aria-label="words.aria"
      @touchstart="guard"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <!-- The shape, its squares faint. -->
      <g :transform="`translate(${BX} ${BY})`">
        <rect v-for="([r, c], i) in cells" :key="`b${i}`" :x="c" :y="r" width="1" height="1" class="square" />
        <path :d="outline" class="outline" />
      </g>
      <line :x1="0.3" :x2="W - 0.3" :y1="TY - 0.5" :y2="TY - 0.5" class="tray-line" />
      <!-- The pieces. -->
      <g
        v-for="i in order" :key="pieces[i].name"
        :transform="`translate(${pieces[i].x} ${pieces[i].y})`"
        class="piece" :class="{ chosen: chosen === i, on: pieces[i].on }"
        tabindex="0"
        @pointerdown="down($event, i)"
        @keydown="key($event, i)"
        @focus="chosen = i"
      >
        <rect v-for="([r, c], j) in pieces[i].shape" :key="j" :x="c" :y="r" width="1" height="1" :fill="COLOURS[pieces[i].name]" class="cell" />
        <path :d="edgesOf(pieces[i].shape)" class="piece-edge" />
        <text :x="digitAt(i)[1] + 0.5" :y="digitAt(i)[0] + 0.5" class="digit">{{ pieces[i].digit }}</text>
      </g>
      <!-- The marks, over everything, in the middle of their squares (a
           piece's digit keeps off them), so it is plain which piece covers each. -->
      <g v-for="[r, c, n] in puzzle.m" :key="`m${n}`" :transform="`translate(${BX + c + 0.5} ${BY + r + 0.5})`" class="mark">
        <circle r="0.3" />
        <text>{{ n }}</text>
      </g>
    </svg>
    <div class="pento-buttons">
      <button type="button" class="ghost" :disabled="chosen < 0" @click="turn">{{ words.rotate }}</button>
      <button type="button" class="ghost" :disabled="chosen < 0" @click="flip">{{ words.flip }}</button>
      <button type="button" class="ghost" @click="again">{{ words.again }}</button>
    </div>
    <p v-if="full" class="pento-done" role="status">{{ words.done }}</p>
    <p v-else class="small">{{ words.hint }}</p>
  </div>
</template>

<style scoped>
.pento-view {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.pento-board {
  width: 100%;
  max-width: 34rem;
  margin: 0 auto;
  display: block;
  touch-action: pan-y;
  user-select: none;
  background: #fff;
  border-radius: 0.6rem;
}
.square {
  fill: #f7f4ee;
  stroke: #d8d2c6;
  stroke-width: 0.02;
}
.outline {
  fill: none;
  stroke: #222;
  stroke-width: 0.07;
  stroke-linecap: square;
}
.tray-line {
  stroke: #ccc;
  stroke-width: 0.03;
  stroke-dasharray: 0.15 0.15;
}
.piece {
  touch-action: none;
  cursor: grab;
  outline: none;
}
.piece .cell {
  stroke: rgba(0, 0, 0, 0.15);
  stroke-width: 0.02;
}
.piece-edge {
  fill: none;
  stroke: #333;
  stroke-width: 0.05;
  stroke-linecap: square;
}
.piece.chosen .piece-edge,
.piece:focus-visible .piece-edge {
  stroke: #b4441e;
  stroke-width: 0.1;
}
.digit {
  font-size: 0.55px;
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
  fill: #333;
  pointer-events: none;
}
.mark {
  pointer-events: none;
}
.mark circle {
  fill: rgba(255, 255, 255, 0.85);
  stroke: #000;
  stroke-width: 0.045;
}
.mark text {
  font-size: 0.38px;
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
}
.pento-buttons {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
}
.pento-rules {
  margin: 0;
}
.pento-done {
  text-align: center;
  font-weight: 700;
}
</style>
