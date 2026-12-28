<script setup>
import { computed, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import NonogramGrid from "./NonogramGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planNonogram, pictureToText, textToPicture } from "./nonogram.js";
import { nonogramDefaults } from "./defaults.js";
import { rasterize } from "./raster.js";
import { phonePicture } from "./phone.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.nonogram.v1", () => nonogramDefaults(lang.value));

usePageSize(() => s.paper);

const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, parseInt(v, 10) || d));
const rows = computed(() => clamp(input.rows, 3, 30, 14));
const cols = computed(() => clamp(input.cols, 3, 30, 26));

// The letters are drawn in the site's font: draw again once it has loaded.
const fontReady = ref(0);
document.fonts?.load?.('800 100px "Heebo"', "אבג abc ñá 123").then(() => fontReady.value++);
const picture = computed(() =>
  input.source === "draw"
    ? textToPicture(input.drawing, rows.value, cols.value)
    : (fontReady.value, rasterize(input.text, rows.value, cols.value, input.weight)),
);
const plan = computed(() => planNonogram(picture.value, { seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
// With the phone version, its own grid when it isn't the printed one (phone.js),
// so its answer key prints too.
const phonePic = computed(() => (input.phone ? (fontReady.value, phonePicture(input)) : null));
const phonePlan = computed(() => (phonePic.value ? planNonogram(phonePic.value, { seed: Math.max(1, parseInt(input.seed, 10) || 1) }) : null));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const rtl = computed(() => lang.value === "he");
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(lang.value === "es" ? "es" : rtl.value ? "he" : "en", key, params);

// Hand drawing: start from the current picture.
function editByHand() {
  s.drawing = pictureToText(picture.value);
  s.source = "draw";
}
// The live settings, not the delayed copy, so a quick drag keeps every square
// and the editor shows each square at once.
const drawn = computed(() => textToPicture(s.drawing, clamp(s.rows, 3, 30, 14), clamp(s.cols, 3, 30, 26)));
const painting = ref(null); // the value being painted while the pointer is down
function paint(r, c, start = false) {
  if (s.source !== "draw") return;
  const pic = drawn.value.map((row) => [...row]);
  if (start) painting.value = pic[r][c] ? 0 : 1;
  if (painting.value == null || pic[r]?.[c] == null || pic[r][c] === painting.value) return;
  pic[r][c] = painting.value;
  s.drawing = pictureToText(pic);
}
const stopPaint = () => (painting.value = null);
// Mouse, finger or pen: the square under the pointer as it moves.
const cellAt = (e) => {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  return el?.dataset?.r != null ? [+el.dataset.r, +el.dataset.c] : null;
};
function pointerDown(e) {
  const at = cellAt(e);
  if (!at) return;
  e.preventDefault();
  cur.value = at;
  paint(...at, true);
}
function pointerMove(e) {
  if (painting.value == null) return;
  const at = cellAt(e);
  if (at) paint(...at);
}
// Keyboard: the arrows move a frame, Space fills or clears its square,
// Shift with the arrows carries the square's colour along.
const cur = ref([0, 0]);
const editing = ref(false);
const said = ref("");
function drawKey(e) {
  const pic = drawn.value;
  // The grid may have shrunk since the frame was last moved.
  const r = Math.min(cur.value[0], pic.length - 1);
  const c = Math.min(cur.value[1], pic[0].length - 1);
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Home: [0, -c], End: [0, pic[0].length - 1 - c] };
  if (moves[e.key]) {
    const [dr, dc] = moves[e.key];
    const next = [Math.min(pic.length - 1, Math.max(0, r + dr)), Math.min(pic[0].length - 1, Math.max(0, c + dc))];
    if (e.shiftKey) {
      painting.value = pic[r][c];
      paint(...next);
      painting.value = null;
    }
    cur.value = next;
  } else if (e.key === " " || e.key === "Enter") {
    paint(r, c, true);
    painting.value = null;
  } else return;
  e.preventDefault();
  const [nr, nc] = cur.value;
  said.value = t("ng.keyAt", { r: nr + 1, c: nc + 1, on: !!drawn.value[nr][nc] });
}
function clearDrawing() {
  s.drawing = "";
}

const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const textPt = f.maxPt;
  const lineMm = textPt * PT_TO_MM * 1.5;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 4;
  const w = f.frameW - 2 * f.mark;
  const notes = input.instructions ? 3 * lineMm + 4 : 0;
  const h = f.frameH - top - f.mark - notes - 6;
  const p = plan.value;
  if (!ok.value) return { textPt, top, cell: 5 };
  const leftU = Math.max(1, ...p.rowClues.map((c) => c.length)) * 0.72 + 0.4;
  const topU = Math.max(1, ...p.colClues.map((c) => c.length)) * 0.72 + 0.4;
  const cell = Math.min(10, w / (p.cols + leftU), h / (p.rows + topU));
  const keyH = f.frameH - top - f.mark - (2 * lineMm + 4) - 6;
  const keyCell = Math.min(10, w / (p.cols + leftU), keyH / (p.rows + topU));
  const pp = phonePlan.value;
  const phoneCell = pp
    ? Math.min(10, w / (pp.cols + Math.max(1, ...pp.rowClues.map((c) => c.length)) * 0.72 + 0.4), keyH / (pp.rows + Math.max(1, ...pp.colClues.map((c) => c.length)) * 0.72 + 0.4))
    : 0;
  return { textPt, top, cell, keyCell, phoneCell };
});

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && layout.value.cell < 4.5) list.push({ level: "warning", code: "ng-small-cells", cell: layout.value.cell.toFixed(1) });
  return list;
});
const level = computed(() => (!ok.value ? "err" : problems.value.some((p) => p.level === "warning") ? "warn" : "ok"));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool" @pointerup="stopPaint" @mouseleave="stopPaint">
    <aside class="panel">
      <div>
        <h1>{{ t("ng.title") }}</h1>
        <p class="sub">{{ t("ng.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="ng-rows">{{ t("ng.rows") }}</label>
          <input id="ng-rows" type="number" min="3" max="30" v-model="s.rows" />
        </div>
        <div>
          <label for="ng-cols">{{ t("ng.cols") }}</label>
          <input id="ng-cols" type="number" min="3" max="30" v-model="s.cols" />
        </div>
      </div>

      <div class="source">
        <label><input type="radio" value="text" v-model="s.source" /> {{ t("ng.fromText") }}</label>
        <label><input type="radio" value="draw" v-model="s.source" /> {{ t("ng.byHand") }}</label>
      </div>

      <template v-if="s.source === 'text'">
        <div class="row">
          <div>
            <label for="ng-text">{{ t("ng.text") }}</label>
            <input id="ng-text" type="text" dir="auto" maxlength="6" v-model="s.text" />
          </div>
          <div>
            <label for="ng-weight">{{ t("ng.weight") }}</label>
            <select id="ng-weight" v-model="s.weight">
              <option value="thin">{{ t("ng.thin") }}</option>
              <option value="normal">{{ t("ng.normal") }}</option>
              <option value="bold">{{ t("ng.bold") }}</option>
            </select>
          </div>
        </div>
        <p class="hint">{{ t("ng.textHint") }}</p>
        <button class="small" @click="editByHand">{{ t("ng.editByHand") }}</button>
      </template>

      <div v-else>
        <p class="hint">{{ t("ng.drawHint") }}</p>
        <div
          class="editor"
          :style="{ gridTemplateColumns: `repeat(${drawn[0].length}, 1fr)` }"
          dir="ltr"
          tabindex="0"
          role="application"
          :aria-label="t('ng.keys')"
          @pointerdown="pointerDown"
          @pointermove="pointerMove"
          @pointerup="stopPaint"
          @pointercancel="stopPaint"
          @keydown="drawKey"
          @focus="editing = true"
          @blur="editing = false"
        >
          <template v-for="(row, r) in drawn" :key="r">
            <span
              v-for="(v, c) in row" :key="c"
              :class="['px', { on: v, here: editing && cur[0] === r && cur[1] === c }]"
              :data-r="r"
              :data-c="c"
            />
          </template>
          <span class="sr-only" aria-live="polite">{{ said }}</span>
        </div>
        <button class="small" @click="clearDrawing">{{ t("ng.clear") }}</button>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ng-paper">{{ t("ng.paper") }}</label>
          <select id="ng-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("ng.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ng.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="plan.given.length" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("ng.otherGiven") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="level">
        <p v-if="ok">{{ t("ng.summary", { rows: plan.rows, cols: plan.cols, filled: picture.flat().filter(Boolean).length }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('ng.sheet.title')" :label="t('ng.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p v-if="input.instructions" class="notes">{{ sheetT("ng.sheet.how") }}</p>
          <NonogramGrid :plan="plan" :picture="picture" :cell="layout.cell" :show-given="input.showGiven" />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('ng.sheet.keyTitle')" :label="t('ng.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p v-if="input.source === 'text'"><b>{{ sheetT("ng.sheet.code") }}</b> {{ input.text }}</p>
          <p class="hint-small">{{ plan.given.length ? sheetT("ng.sheet.keyGiven", { n: plan.given.length }) : sheetT("ng.sheet.keyHow") }}</p>
          <NonogramGrid :plan="plan" :picture="picture" :cell="layout.keyCell" solution />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey && ok && phonePlan && !phonePlan.problems.some((p) => p.level === 'error')" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('ng.sheet.keyPhone')" :label="t('ng.pageKeyPhone')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.textPt}pt` }">
          <p><b>{{ sheetT("ng.sheet.code") }}</b> {{ input.text }}</p>
          <p class="hint-small">{{ sheetT("ng.sheet.keyPhoneHow") }}</p>
          <NonogramGrid :plan="phonePlan" :picture="phonePic" :cell="layout.phoneCell" solution />
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
button.small {
  margin-top: 6px;
  padding: 5px 10px;
  font-size: 13px;
}
.source {
  display: flex;
  gap: 16px;
  font-size: 14px;
}
.source label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.editor {
  display: grid;
  gap: 1px;
  background: var(--border);
  border: 1px solid var(--border);
  margin-top: 6px;
  user-select: none;
  touch-action: none;
  max-width: 100%;
}
.editor:focus-visible {
  outline: 3px solid var(--focus, #1d4ed8);
  outline-offset: 2px;
}
.px.here {
  outline: 2px solid #1d4ed8;
  outline-offset: -2px;
  position: relative;
  z-index: 1;
}
.px.on.here {
  outline-color: #fde047;
}
.px {
  aspect-ratio: 1;
  background: #fff;
  cursor: pointer;
}
.px.on {
  background: var(--ink, #1c1917);
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.notes {
  text-align: center;
}
.hint-small {
  font-size: 0.85em;
  color: #444;
}
</style>
