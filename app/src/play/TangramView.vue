<script setup>
// A tangram silhouette to fill on the screen: the outline with its marks, and
// the seven pieces, each with its digit, below it. Drag a piece into the
// shape (it snaps to the grid of small triangles when it fits); tap the
// chosen piece again, or the button, to turn it a quarter; flip it over with
// the other. With keys: Tab to a piece, arrows move it a square, R turns,
// F flips. Pieces stay where they were left on this device (store).
import { computed, reactive, ref, watch } from "vue";
import { COLOURS, ORIENT, PIECES, flip as flipTris, norm, outlineOf, turn as turnTris } from "../tools/tangram/pieces.js";

const props = defineProps({
  // { t: the outline's small triangles [[r, c, t]], m: marks [[x, y, n, big]], p: pieces [[name, kind, digit]] }
  puzzle: { type: Object, required: true },
  words: { type: Object, required: true },
  store: { type: String, default: "" },
});

const k = (r, c, t) => `${r},${c},${t}`;
const tris = props.puzzle.t;
const rows = Math.max(...tris.map(([r]) => r)) + 1;
const cols = Math.max(...tris.map(([, c]) => c)) + 1;
const board = new Set(tris.map((x) => k(...x)));
const GAP = 0.5;
const W = Math.max(cols, 9) + 1; // the drawing's width in unit squares
const BX = Math.round((W - cols) / 2);
const BY = 0.5;
const TY = BY + rows + 1; // where the tray starts

const sizeOf = (shape) => [Math.max(...shape.map(([r]) => r)) + 1, Math.max(...shape.map(([, c]) => c)) + 1];
const CX = [0.5, 0.75, 0.5, 0.25];
const CY = [0.25, 0.5, 0.75, 0.5];

// Each piece's place in the tray, as in the classic square, in rows.
const homes = (() => {
  const out = [];
  let x = 0.5;
  let y = TY;
  let rowH = 0;
  for (const [name] of props.puzzle.p) {
    const [h, w] = sizeOf(PIECES[name]);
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
const H = Math.max(homes.bottom, TY + 3);

const fresh = () => props.puzzle.p.map(([name, kind, digit], i) => ({ name, kind, digit, shape: PIECES[name], x: homes.at[i].x, y: homes.at[i].y, on: false }));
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

// Small triangles the other pieces on the board take.
function takenBy(except) {
  const out = new Set();
  pieces.forEach((p, i) => {
    if (i === except || !p.on) return;
    for (const [r, c, t] of p.shape) out.add(k(Math.round(p.y - BY) + r, Math.round(p.x - BX) + c, t));
  });
  return out;
}
/** Put piece i on the board where it is, if it fits there; otherwise false. */
function snap(i) {
  const p = pieces[i];
  const r0 = Math.round(p.y - BY);
  const c0 = Math.round(p.x - BX);
  const taken = takenBy(i);
  const fits = p.shape.every(([r, c, t]) => board.has(k(r0 + r, c0 + c, t)) && !taken.has(k(r0 + r, c0 + c, t)));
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
  p.shape = norm(turn ? turnTris(p.shape) : flipTris(p.shape));
  const [h2, w2] = sizeOf(p.shape);
  p.x = Math.round(cx - w2 / 2);
  p.y = Math.round(cy - h2 / 2 - BY) + BY;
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
  return tris.every((x) => taken.has(k(...x)));
});

// Dragging, with the mouse or a finger, in the drawing's units.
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

const loops = (shape) =>
  outlineOf(shape)
    .map((loop) => "M" + loop.map(([x, y]) => `${x} ${y}`).join("L") + "Z")
    .join("");
const outline = loops(tris);
// The digit in the piece's middle; on the board, away from the marks.
const marks = props.puzzle.m.map(([x, y, n, big]) => ({ x: BX + x, y: BY + y, n, big }));
function digitAt(i) {
  const p = pieces[i];
  const spots = p.shape.map(([r, c, t]) => [c + CX[t], r + CY[t]]);
  const mx = spots.reduce((a, [x]) => a + x, 0) / spots.length;
  const my = spots.reduce((a, [, y]) => a + y, 0) / spots.length;
  if (!p.on) return [mx, my];
  const far = ([x, y]) => Math.min(1, ...marks.map((m) => Math.hypot(m.x - (p.x + x), m.y - (p.y + y))));
  if (far([mx, my]) >= 0.6) return [mx, my];
  return spots.map(([x, y]) => [(mx + x) / 2, (my + y) / 2]).sort((a, b) => far(b) - far(a))[0];
}
</script>

<template>
  <div class="tangram-view">
    <p class="tg-rules">{{ words.rules }}</p>
    <svg
      ref="svg"
      class="tg-board"
      :viewBox="`0 0 ${W} ${H}`"
      role="application"
      :aria-label="words.aria"
      @touchstart="guard"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <path :d="outline" :transform="`translate(${BX} ${BY})`" class="shape" />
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
        <path :d="loops(pieces[i].shape)" :fill="COLOURS[pieces[i].kind]" class="piece-edge" />
        <text :x="digitAt(i)[0]" :y="digitAt(i)[1]" class="digit">{{ pieces[i].digit }}</text>
      </g>
      <!-- The marks, over everything (a piece's digit keeps off them), so it
           is plain which piece covers each. -->
      <g v-for="m in marks" :key="`m${m.n}`" :transform="`translate(${m.x} ${m.y})`" class="mark">
        <circle :r="m.big ? 0.3 : 0.2" />
        <text :class="{ small: !m.big }">{{ m.n }}</text>
      </g>
    </svg>
    <div class="tg-buttons">
      <button type="button" class="ghost" :disabled="chosen < 0" @click="turn">{{ words.rotate }}</button>
      <button type="button" class="ghost" :disabled="chosen < 0" @click="flip">{{ words.flip }}</button>
      <button type="button" class="ghost" @click="again">{{ words.again }}</button>
    </div>
    <p v-if="full" class="tg-done" role="status">{{ words.done }}</p>
    <p v-else class="small">{{ words.hint }}</p>
  </div>
</template>

<style scoped>
.tangram-view {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.tg-board {
  width: 100%;
  max-width: 34rem;
  margin: 0 auto;
  display: block;
  touch-action: pan-y;
  user-select: none;
  background: #fff;
  border-radius: 0.6rem;
}
.shape {
  fill: #f1ece2;
  stroke: #222;
  stroke-width: 0.07;
  stroke-linejoin: round;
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
.piece-edge {
  stroke: #333;
  stroke-width: 0.05;
  stroke-linejoin: round;
}
.piece.chosen .piece-edge,
.piece:focus-visible .piece-edge {
  stroke: #b4441e;
  stroke-width: 0.1;
}
.digit {
  font-size: 0.5px;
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
  stroke-width: 0.04;
}
.mark text {
  font-size: 0.38px;
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
}
.mark text.small {
  font-size: 0.26px;
}
.tg-buttons {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
}
.tg-rules {
  margin: 0;
}
.tg-done {
  text-align: center;
  font-weight: 700;
}
</style>
