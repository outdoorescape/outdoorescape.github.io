<script setup>
// The encoded message as cells: the code on top, a space to write the
// letter under it. With `solution`, the letter is filled in (answer key).
import { CELL } from "./ciphers.js";

defineProps({
  words: { type: Array, required: true },
  cellW: { type: Number, required: true }, // ems
  sizePt: { type: Number, required: true },
  dir: { type: String, default: "rtl" },
  sums: { type: Array, default: null },
  solution: { type: Boolean, default: false },
  letters: { type: Array, default: null }, // the answer's letters per word (finals restored), for the solution
});

const em = (v) => `${v}em`;
</script>

<template>
  <div class="cells" :dir="dir" :style="{ fontSize: `${sizePt}pt`, columnGap: em(CELL.wordGap), rowGap: em(CELL.rowGap) }">
    <template v-for="(word, w) in words" :key="w">
    <!-- An Enter in the message: a new row, with a little more space -->
    <span v-if="word.br" class="row-break" />
    <div class="word" :style="{ gap: em(CELL.gap) }">
      <div
        v-for="(it, i) in word" :key="i"
        class="cell" :class="{ pass: !it.letter }"
        :style="{ width: em(it.letter ? cellW : CELL.passW) }"
      >
        <div class="code" :style="{ height: em(CELL.codeH), lineHeight: em(CELL.codeH) }"><bdi>{{ it.code }}</bdi></div>
        <div class="write" :style="{ height: em(CELL.writeH) }">
          <span v-if="solution && it.letter" class="answer">{{ letters ? letters[w][i] : it.plain }}</span>
        </div>
      </div>
      <div v-if="sums" class="sum" :style="{ height: em(CELL.codeH), lineHeight: em(CELL.codeH) }">
        <bdi dir="ltr">= {{ sums[w] }}</bdi>
      </div>
    </div>
    </template>
  </div>
</template>

<style scoped>
.cells {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
}
.row-break {
  flex-basis: 100%;
  height: 0;
}
.word {
  display: flex;
  flex-wrap: wrap; /* only a word wider than the line breaks inside */
  flex-shrink: 0;
  max-width: 100%;
  row-gap: inherit;
}
.cell {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: center;
}
.code {
  font-weight: 700;
  font-family: "Frank Ruhl Libre", "David", serif;
  white-space: nowrap;
}
.write {
  border-bottom: 0.6pt solid #333;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.pass .write {
  border-bottom: none;
}
.answer {
  color: #1d4ed8;
  font-weight: 700;
  line-height: 1.2;
}
.sum {
  font-size: 0.7em;
  color: #444;
  white-space: nowrap;
  padding-inline-start: 0.4em;
  align-self: flex-start;
  margin-top: 0.3em;
}
</style>
