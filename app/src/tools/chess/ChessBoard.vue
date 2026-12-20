<script setup>
// A chessboard drawn at true size, with its pieces and the file and rank
// names, white at the bottom. For the answer key, the mating move's squares
// are marked and joined by an arrow.
import { computed } from "vue";
import { FILES } from "./chess.js";

const props = defineProps({
  board: { type: Array, required: true }, // 64 FEN letters, a8 first
  cell: { type: Number, required: true }, // mm
  move: { type: Object, default: null }, // { from, to } to mark
});

// Solid shapes, drawn white under the outline for white pieces and black for
// black ones. U+FE0E keeps phones from showing the pawn as an emoji.
const SOLID = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
const OUTLINE = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙" };
const VS = "\uFE0E";

const edge = computed(() => props.cell * 0.55);
const size = computed(() => 8 * props.cell + 2 * edge.value);
const at = (sq) => ({ x: edge.value + (sq % 8) * props.cell, y: edge.value + Math.floor(sq / 8) * props.cell });
const squares = computed(() =>
  props.board.map((p, sq) => ({
    sq,
    ...at(sq),
    dark: (Math.floor(sq / 8) + (sq % 8)) % 2 === 1,
    piece: p ? p.toUpperCase() : "",
    white: p && p === p.toUpperCase(),
  })),
);
const arrow = computed(() => {
  if (!props.move) return null;
  const c = props.cell / 2;
  const a = at(props.move.from);
  const b = at(props.move.to);
  return { x1: a.x + c, y1: a.y + c, x2: b.x + c, y2: b.y + c };
});
</script>

<template>
  <svg :viewBox="`0 0 ${size} ${size}`" :style="{ width: `${size}mm`, height: `${size}mm` }" class="board" dir="ltr">
    <defs>
      <marker id="ch-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill="#1d4ed8" />
      </marker>
    </defs>
    <g v-for="s in squares" :key="s.sq">
      <rect :x="s.x" :y="s.y" :width="cell" :height="cell" :style="{ fill: s.dark ? 'var(--card-board-dark, #c9c9c9)' : 'var(--card-board-light, #fff)' }" />
      <rect
        v-if="move && (s.sq === move.from || s.sq === move.to)"
        :x="s.x" :y="s.y" :width="cell" :height="cell" fill="#ffe066" opacity="0.8"
      />
      <template v-if="s.piece">
        <text
          :x="s.x + cell / 2" :y="s.y + cell * 0.54" :font-size="cell * 0.82"
          text-anchor="middle" dominant-baseline="central" class="piece"
          :fill="s.white ? '#fff' : '#000'"
        >{{ SOLID[s.piece] + VS }}</text>
        <text
          v-if="s.white"
          :x="s.x + cell / 2" :y="s.y + cell * 0.54" :font-size="cell * 0.82"
          text-anchor="middle" dominant-baseline="central" class="piece" fill="#000"
        >{{ OUTLINE[s.piece] + VS }}</text>
      </template>
    </g>
    <line
      v-if="arrow" v-bind="arrow" stroke="#1d4ed8" :stroke-width="cell * 0.07" stroke-opacity="0.75"
      stroke-linecap="round" marker-end="url(#ch-head)"
    />
    <rect :x="edge" :y="edge" :width="8 * cell" :height="8 * cell" fill="none" stroke="#000" :stroke-width="cell * 0.03" />
    <g class="labels" :font-size="cell * 0.3">
      <text
        v-for="(f, c) in FILES" :key="`f${c}`"
        :x="edge + c * cell + cell / 2" :y="size - edge / 2" text-anchor="middle" dominant-baseline="central"
      >{{ f }}</text>
      <text
        v-for="r in 8" :key="`r${r}`"
        :x="edge / 2" :y="edge + (r - 1) * cell + cell / 2" text-anchor="middle" dominant-baseline="central"
      >{{ 9 - r }}</text>
    </g>
  </svg>
</template>

<style scoped>
.board {
  display: block;
  direction: ltr;
}
.piece {
  font-family: "DejaVu Sans", "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", "Noto Sans Symbols", serif;
}
.labels {
  font-family: system-ui, sans-serif;
  fill: #333;
}
</style>
