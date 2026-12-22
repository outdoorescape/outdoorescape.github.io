<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import ChessBoard from "./ChessBoard.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { useFillCard } from "../../print/fillCard.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { analyse, answersOf, codeChars, generateMate, LEVEL_NAMES, parseFen } from "./chess.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const MAX_BOARDS = 8;

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.chess.v1", () => ({
  message: "435", // the code: one board per digit (or letter)
  by: "rank", // rank: the digit 1–8 | file: the letter a–h
  level: "medium",
  layout: "pages", // pages: a board per page, to hang in different places | one: all on one page
  custom: {}, // board index → the organiser's own position (FEN)
  answerKey: true,
  paper: "A6",
  landscape: true, // a board per card: the board beside its words, like the Timna cards
  seed: 1,
  phone: false,
}));
usePageSize(() => s.paper, () => !!s.landscape);
s.custom ||= {};

const code = computed(() => codeChars(input.message, input.by));

// Generated positions, found in a worker so the page doesn't freeze.
const found = reactive({}); // key → { fen, mate } | "busy" | "none"
const keyOf = (i, want) => `${input.by}|${input.level}|${input.seed}|${i}|${want}`;
let worker = null;
function startWorker() {
  if (worker || typeof Worker === "undefined") return worker;
  try {
    worker = new Worker(new URL("./chess.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => {
      found[e.data.key] = e.data.result || "none";
    };
  } catch {
    worker = null;
  }
  return worker;
}
onBeforeUnmount(() => worker?.terminate());

function request(i, want) {
  const key = keyOf(i, want);
  if (found[key]) return;
  const opts = { want, by: input.by, level: input.level, seed: input.seed * 100 + i };
  found[key] = "busy";
  const w = startWorker();
  if (w) w.postMessage({ key, opts });
  else found[key] = generateMate(opts) || "none";
}
watch(
  () => [code.value.chars.join(""), input.by, input.level, input.seed],
  () => {
    if (code.value.bad.length) return;
    code.value.chars.slice(0, MAX_BOARDS).forEach((want, i) => request(i, want));
  },
  { immediate: true },
);

const boards = computed(() => {
  if (code.value.bad.length) return [];
  return code.value.chars.slice(0, MAX_BOARDS).map((want, i) => {
    const own = String(input.custom?.[i] || "").trim();
    const gen = found[keyOf(i, want)];
    const fen = own || (gen && typeof gen === "object" ? gen.fen : "");
    const busy = !own && gen === "busy";
    const failed = !own && gen === "none";
    const a = fen ? analyse(fen) : null;
    const problems = [];
    if (a) {
      problems.push(...a.problems.map((code) => ({ level: "error", code })));
      if (!a.problems.length) {
        if (!a.white) problems.push({ level: "error", code: "ch-black-to-move" });
        const answers = answersOf(a.mates, input.by);
        if (!a.mates.length) problems.push({ level: "error", code: "ch-no-mate" });
        else if (answers.length > 1) problems.push({ level: "error", code: "ch-many-mates", moves: a.mates.map((m) => m.san).join(", ") });
        else if (answers[0] !== want) problems.push({ level: "error", code: "ch-wrong-answer", got: answers[0], want });
        problems.push(...a.warnings.map((code) => ({ level: "warning", code })));
      }
    }
    if (failed) problems.push({ level: "error", code: "ch-not-found" });
    const ok = !!a && !problems.some((p) => p.level === "error");
    return { i, want, fen, own: !!own, busy, ok, problems, board: a?.board || parseFen(fen)?.board, mates: a?.mates || [] };
  });
});

const problems = computed(() => {
  const list = [];
  if (!code.value.chars.length) list.push({ level: "error", code: "ch-no-code" });
  if (code.value.bad.length) list.push({ level: "error", code: input.by === "file" ? "ch-bad-letters" : "ch-bad-digits", chars: code.value.bad.join(" ") });
  if (code.value.chars.length > MAX_BOARDS) list.push({ level: "warning", code: "ch-too-many", max: MAX_BOARDS });
  return list;
});
const busy = computed(() => boards.value.some((b) => b.busy));
const ok = computed(() => !problems.value.some((p) => p.level === "error") && boards.value.length > 0 && boards.value.every((b) => b.ok));

const rtl = computed(() => lang.value === "he");
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);

const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
const units = 8 + 2 * 0.55;
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.5;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 4;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - 4;
  // One board on a page: room for three lines of words under it, or (on a
  // landscape card) the board as tall as the card with the words beside it.
  const side = !!input.landscape;
  const single = side
    ? Math.min(16, (h - 2) / units, (w * 0.56) / units)
    : Math.min(16, w / units, (h - 3 * lineMm - 6) / units);
  // Several on one page: a grid with a line under each board.
  const n = Math.max(1, boards.value.length);
  const fit = (cols) => {
    const rows = Math.ceil(n / cols);
    return Math.min(16, (w - (cols - 1) * 4) / cols / units, (h - 4 * lineMm - rows * (lineMm + 4)) / rows / units);
  };
  let cols = 1;
  for (let c = 2; c <= Math.min(n, 4); c++) if (fit(c) > fit(cols)) cols = c;
  const grid = fit(cols);
  return { textPt, top, w, h, side, single, grid, cols, lineMm };
});

const total = computed(() => boards.value.length);
const whichLine = (k) =>
  total.value === 1
    ? sheetT(input.by === "file" ? "ch.sheet.fileAll" : "ch.sheet.rankAll")
    : sheetT(input.by === "file" ? "ch.sheet.fileK" : "ch.sheet.rankK", { k: k + 1, n: total.value });

function useGenerated(b) {
  const gen = found[keyOf(b.i, b.want)];
  if (gen && typeof gen === "object") s.custom[b.i] = gen.fen;
}
function clearOwn(i) {
  delete s.custom[i];
}

// Beside the board, the words grow to fill their column.
const root = ref(null);
useFillCard(
  root,
  () => ({ min: 6.5, max: frame.value.maxPt * 1.6 }),
  () => [input, frame.value, boards.value.map((b) => b.fen)],
);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool" ref="root">
    <aside class="panel">
      <div>
        <h1>{{ t("ch.title") }}</h1>
        <p class="sub">{{ t("ch.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="ch-msg">{{ t("ch.code") }}</label>
        <input id="ch-msg" type="text" dir="ltr" v-model="s.message" />
        <p class="hint">{{ t(s.by === "file" ? "ch.codeHintFile" : "ch.codeHintRank") }}</p>
      </div>

      <div class="row">
        <div>
          <label for="ch-by">{{ t("ch.by") }}</label>
          <select id="ch-by" v-model="s.by">
            <option value="rank">{{ t("ch.byRank") }}</option>
            <option value="file">{{ t("ch.byFile") }}</option>
          </select>
        </div>
        <div>
          <label for="ch-level">{{ t("ch.level") }}</label>
          <select id="ch-level" v-model="s.level">
            <option v-for="l in LEVEL_NAMES" :key="l" :value="l">{{ t("ch.level." + l) }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ch-layout">{{ t("ch.layout") }}</label>
          <select id="ch-layout" v-model="s.layout">
            <option value="pages">{{ t("ch.layoutPages") }}</option>
            <option value="one">{{ t("ch.layoutOne") }}</option>
          </select>
        </div>
        <div>
          <label for="ch-paper">{{ t("ch.paper") }}</label>
          <select id="ch-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="boards">
        <div v-for="b in boards" :key="b.i" class="board-row" :class="{ bad: !b.busy && !b.ok }">
          <div class="board-head">
            <b>{{ t("ch.boardN", { n: b.i + 1 }) }}</b>
            <span>→ {{ b.want }}</span>
            <span v-if="b.busy" class="muted">{{ t("ch.finding") }}</span>
            <span v-else-if="b.mates.length" dir="ltr" class="move">{{ b.mates.map((m) => m.san).join(", ") }}</span>
            <span v-if="b.own" class="tag">{{ t("ch.ownTag") }}</span>
          </div>
          <p v-for="(p, k) in b.problems" :key="k" class="board-problem">{{ t("problem." + p.code, p) }}</p>
          <details :open="b.own">
            <summary>{{ t("ch.own") }}</summary>
            <input type="text" dir="ltr" class="fen" v-model="s.custom[b.i]" :placeholder="b.own ? '' : b.fen" spellcheck="false" />
            <div class="own-buttons">
              <button v-if="!b.own" @click="useGenerated(b)">{{ t("ch.editThis") }}</button>
              <button v-else @click="clearOwn(b.i)">{{ t("ch.backToGenerated") }}</button>
            </div>
          </details>
        </div>
        <p class="hint">{{ t("ch.ownHint") }}</p>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ch.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok && !busy ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="busy">{{ t("ch.finding") }}</p>
        <p v-else-if="ok">{{ t("ch.summary", { n: boards.length }) }}</p>
        <p v-else-if="boards.some((b) => !b.ok)">{{ t("ch.fixBoards") }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("ch.tip") }}</p>
    </aside>

    <main class="pages" v-if="boards.length && boards.every((b) => b.board)">
      <template v-if="input.layout === 'pages'">
        <PrintSheet
          v-for="b in boards" :key="b.i"
          :geo="frame" :dir="sheetDir" :title="sheetT('ch.sheet.title')" :label="t('ch.pageBoard', { n: b.i + 1 })"
        >
          <div
            v-if="layout.side" class="body side"
            :style="{ top: mm(layout.top), bottom: mm(frame.mark + 1), left: mm(frame.mark), right: mm(frame.mark) }"
          >
            <ChessBoard :board="b.board" :cell="layout.single" :data-fig="`board-${b.i + 1}`" />
            <div class="words fit">
              <p class="task">{{ sheetT("ch.sheet.task") }}</p>
              <p>{{ whichLine(b.i) }}</p>
              <p class="answer-box"><span class="blank"></span></p>
              <p class="small">{{ total > 1 ? sheetT("ch.sheet.boardKofN", { k: b.i + 1, n: total }) + " · " : "" }}{{ sheetT("ch.sheet.rules") }}</p>
            </div>
          </div>
          <div v-else class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
            <ChessBoard :board="b.board" :cell="layout.single" :data-fig="`board-${b.i + 1}`" />
            <p class="task">{{ sheetT("ch.sheet.task") }}</p>
            <p>{{ whichLine(b.i) }}</p>
            <p class="small">{{ total > 1 ? sheetT("ch.sheet.boardKofN", { k: b.i + 1, n: total }) + " · " : "" }}{{ sheetT("ch.sheet.rules") }}</p>
          </div>
        </PrintSheet>
      </template>
      <PrintSheet v-else :geo="frame" :dir="sheetDir" :title="sheetT('ch.sheet.title')" :label="t('ch.pageAll')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p class="task">{{ sheetT("ch.sheet.taskAll") }}</p>
          <p v-if="total > 1">{{ sheetT(input.by === "file" ? "ch.sheet.allFile" : "ch.sheet.allRank") }}</p>
          <div class="grid" :style="{ gridTemplateColumns: `repeat(${layout.cols}, auto)` }">
            <figure v-for="b in boards" :key="b.i">
              <ChessBoard :board="b.board" :cell="layout.grid" :data-fig="`board-${b.i + 1}`" />
              <figcaption>{{ sheetT(input.by === "file" ? "ch.sheet.gridFile" : "ch.sheet.gridRank", { k: b.i + 1 }) }}</figcaption>
            </figure>
          </div>
          <p class="small">{{ sheetT("ch.sheet.rules") }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('ch.sheet.keyTitle')" :label="t('ch.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p><b>{{ sheetT("ch.sheet.code") }}</b> <span dir="ltr">{{ boards.map((b) => b.want).join("") }}</span></p>
          <div class="grid" :style="{ gridTemplateColumns: `repeat(${layout.cols}, auto)` }">
            <figure v-for="b in boards" :key="b.i">
              <ChessBoard :board="b.board" :cell="layout.grid" :move="b.mates[0]" />
              <figcaption>
                {{ sheetT("ch.sheet.boardN", { k: b.i + 1 }) }}
                <bdi dir="ltr" class="move">{{ b.mates.map((m) => m.san).join(", ") }}</bdi>
                {{ sheetT("ch.sheet.gives") }} <b>{{ b.want }}</b>
              </figcaption>
            </figure>
          </div>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
.boards {
  display: grid;
  gap: 6px;
}
.board-row {
  border: 1px solid var(--line, #ddd);
  border-radius: 8px;
  padding: 6px 8px;
  font-size: 0.9em;
}
.board-row.bad {
  border-color: #c0392b;
}
.board-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
}
.board-problem {
  color: #b03a2e;
  margin: 4px 0 0;
}
.muted {
  opacity: 0.7;
}
.tag {
  font-size: 0.8em;
  border: 1px solid currentColor;
  border-radius: 999px;
  padding: 0 6px;
}
.move {
  font-family: ui-monospace, monospace;
}
details summary {
  cursor: pointer;
  margin-top: 4px;
}
.fen {
  width: 100%;
  font-family: ui-monospace, monospace;
  font-size: 0.85em;
  margin-top: 4px;
}
.own-buttons {
  margin-top: 4px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2.5mm;
  font-family: var(--card-font);
  color: var(--card-ink);
  text-align: center;
}
.body p {
  margin: 0;
}
.task {
  font-weight: 800;
  color: var(--card-accent);
}
/* A landscape card: the board on one side, its words filling the other. */
.body.side {
  flex-direction: row;
  align-items: center;
  gap: 4mm;
}
.words {
  flex: 1;
  align-self: stretch;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.6em;
}
.answer-box .blank {
  display: inline-block;
  width: 1.6em;
  height: 1.8em;
  background: var(--card-slot-bg);
  border: 0.45mm solid var(--card-slot-rule);
  border-radius: 0.25em;
}
.small {
  font-size: 0.8em;
  color: #444;
}
.grid {
  display: grid;
  gap: 3mm 4mm;
  justify-content: center;
}
figure {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1mm;
}
figcaption {
  font-size: 0.85em;
}
</style>
