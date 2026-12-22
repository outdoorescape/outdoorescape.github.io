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
// What's typed in the boxes stays on this phone, for this station.
import { reactive, watch } from "vue";

const props = defineProps({
  card: { type: Object, required: true },
  store: { type: String, default: "" }, // where the boxes are kept (localStorage)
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
</script>

<template>
  <div class="phone-card" :dir="card.d">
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
hr {
  border: 0;
  border-top: 1.5px dashed rgb(0 0 0 / 0.2);
  margin: 14px 0;
}
</style>
