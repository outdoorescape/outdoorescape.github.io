<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { layoutStrip, planScytale, rodTemplate } from "./scytale.js";
import { EXAMPLE_MESSAGE } from "../exampleMessage.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: EXAMPLE_MESSAGE.he },
  en: { message: EXAMPLE_MESSAGE.en },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.scytale.v1", () => ({
  ...DEFAULTS[lang.value],
  rodD: 30,
  stripW: 12,
  fontPt: 14,
  perTurnAuto: true,
  lettersPerTurn: 10,
  filler: "random",
  keepSpaces: false,
  markStart: true,
  rodTemplate: true,
  answerKey: true,
  phone: false,
  paper: "A4",
  seed: 1,
}));

usePageSize(() => s.paper);

const plan = computed(() =>
  planScytale({
    ...input,
    lettersPerTurn: input.perTurnAuto ? 0 : input.lettersPerTurn,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);

// Switching "auto" off starts from the number auto had chosen.
function toggleAuto() {
  if (!s.perTurnAuto && plan.value.perTurn) s.lettersPerTurn = plan.value.perTurn;
}
const frame = computed(() => sheetGeometry(input.paper));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const layout = computed(() => (ok.value ? layoutStrip(plan.value, frame.value) : null));
const rod = computed(() => (ok.value ? rodTemplate(plan.value, frame.value) : null));

const sheetDir = computed(() => (plan.value.rtl ? "rtl" : "ltr"));
// Labels printed on the sheets follow the message's language.
const sheetT = (key, params) => tIn(plan.value.rtl ? "he" : "en", key, params);

const range = computed(() => {
  const p = plan.value;
  const r = (v) => Math.round(v * 10) / 10;
  return { min: r(Math.max(0, p.rodD - p.tolerance)), max: r(p.rodD + p.tolerance) };
});

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && input.rodTemplate) {
    if (!rod.value.fits) list.push({ level: "warning", code: "rod-too-big" });
    else if (!rod.value.enough) list.push({ level: "warning", code: "rod-too-short" });
  }
  return list;
});
const errors = computed(() => problems.value.filter((p) => p.level === "error"));
const statusKind = computed(() => (errors.value.length ? "err" : problems.value.length ? "warn" : "ok"));

const fontMm = computed(() => plan.value.fontPt * 0.3528);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("scytale.title") }}</h1>
        <p class="sub">{{ t("scytale.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="sc-msg">{{ t("scytale.message") }}</label>
        <textarea id="sc-msg" v-model="s.message" dir="auto" rows="3" class="short" />
      </div>

      <div class="row">
        <div>
          <label for="sc-rod">{{ t("scytale.rodD") }}</label>
          <input id="sc-rod" type="number" min="5" max="200" step="0.5" v-model.number="s.rodD" />
        </div>
        <div>
          <label for="sc-w">{{ t("scytale.stripW") }}</label>
          <input id="sc-w" type="number" min="5" max="40" step="1" v-model.number="s.stripW" />
        </div>
      </div>
      <p class="hint">{{ t("scytale.rodHint") }}</p>

      <div class="row">
        <div>
          <label for="sc-font">{{ t("scytale.font") }}</label>
          <input id="sc-font" type="number" min="6" max="30" step="1" v-model.number="s.fontPt" />
        </div>
        <div>
          <label for="sc-per" class="per-turn-label">
            {{ t("scytale.perTurn") }}
            <span class="auto-check">
              <input type="checkbox" v-model="s.perTurnAuto" @change="toggleAuto" /> {{ t("scytale.auto") }}
            </span>
          </label>
          <input
            v-if="s.perTurnAuto"
            id="sc-per" type="number" disabled :value="plan.perTurn || ''"
          />
          <input v-else id="sc-per" type="number" min="1" max="60" step="1" v-model.number="s.lettersPerTurn" />
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="sc-fill">{{ t("scytale.filler") }}</label>
          <select id="sc-fill" v-model="s.filler">
            <option value="random">{{ t("scytale.fillerRandom") }}</option>
            <option value="dots">{{ t("scytale.fillerDots") }}</option>
          </select>
        </div>
        <div>
          <label for="sc-paper">{{ t("scytale.paper") }}</label>
          <select id="sc-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.keepSpaces" /> {{ t("scytale.keepSpaces") }}</label>
        <label><input type="checkbox" v-model="s.markStart" /> {{ t("scytale.markStart") }}</label>
        <label><input type="checkbox" v-model="s.rodTemplate" /> {{ t("scytale.rodTemplate") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("scytale.answerKey") }}</label>
        <label><input type="checkbox" v-model="s.phone" /> {{ t("scytale.phone") }}</label>
      </div>
      <p v-if="input.phone" class="hint">{{ t("scytale.phoneHint") }}</p>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="errors.length > 0">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1" v-if="s.filler === 'random'">
          {{ t("common.reshuffle") }}
        </button>
        <SettingsHistory />
      </div>

      <div class="status" :class="statusKind">
        <template v-if="ok">
          <p>
            {{ t("scytale.summary", {
              perTurn: plan.perTurn, turns: plan.turns, length: plan.stripLength, pieces: layout.pieces,
            }) }}
          </p>
          <p>{{ t("scytale.tolerance", range) }}</p>
        </template>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("scytale.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <!-- The strip, cut into pieces -->
      <PrintSheet
        v-for="(pieces, pi) in layout.pages"
        :key="'p' + pi"
        :geo="frame"
        :dir="sheetDir"
        :label="t('scytale.pageStrip', { n: pi + 1, total: layout.pages.length })"
      >
        <div v-for="piece in pieces" :key="piece.index">
          <div class="piece-label top" :style="{ left: mm(piece.x - 3), width: mm(plan.stripW + 6), top: 0, height: mm(piece.y) }">
            <strong v-if="piece.index === 0 && input.markStart">▼ {{ sheetT("scytale.sheet.start") }}</strong>
            <span>{{ sheetT("scytale.sheet.piece", { n: piece.index + 1 }) }}</span>
          </div>
          <div
            class="strip"
            :style="{ left: mm(piece.x), top: mm(piece.y), width: mm(plan.stripW), height: mm(piece.length) }"
          >
            <div
              v-for="k in piece.count"
              :key="k"
              class="strip-letter"
              :style="{
                top: mm((k - 1) * plan.pitch),
                height: mm(plan.pitch),
                lineHeight: mm(plan.pitch),
                fontSize: `${plan.fontPt}pt`,
              }"
            >{{ plan.strip[piece.first + k - 1].char }}</div>
          </div>
          <div
            v-if="piece.index < layout.pieces - 1"
            class="piece-label bottom"
            :style="{ left: mm(piece.x - 3), width: mm(plan.stripW + 6), top: mm(piece.y + piece.length + 1) }"
          >▼ {{ sheetT("scytale.sheet.joinNext", { n: piece.index + 2 }) }}</div>
        </div>
      </PrintSheet>

      <!-- Paper tube of the right diameter -->
      <PrintSheet v-if="input.rodTemplate && rod.fits" :geo="frame" :dir="sheetDir" :label="t('scytale.pageRod')">
        <div class="rod-title">
          <strong>{{ sheetT("scytale.sheet.rodTitle", { d: plan.rodD }) }}</strong>
          <span>{{ sheetT("scytale.sheet.rodHow") }}</span>
        </div>
        <div
          class="rod"
          :style="{
            left: mm((frame.frameW - rod.width - rod.tab) / 2),
            top: mm(18),
            width: mm(rod.width),
            height: mm(rod.height),
          }"
        />
        <div
          class="rod-tab"
          :style="{
            left: mm((frame.frameW - rod.width - rod.tab) / 2 + rod.width),
            top: mm(18),
            width: mm(rod.tab),
            height: mm(rod.height),
          }"
        ><span>{{ sheetT("scytale.sheet.glue") }}</span></div>
      </PrintSheet>

      <!-- Answer key -->
      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame"
        :dir="sheetDir"
        :title="sheetT('scytale.sheet.keyTitle')"
        :label="t('scytale.pageKey')"
      >
        <div class="key" :style="{ top: mm(frame.titlePt * 0.3528 * 1.9 + 8) }">
          <p class="key-message">{{ sheetT("scytale.sheet.message") }} {{ input.message.trim() }}</p>
          <p>
            {{ sheetT("scytale.sheet.specs", {
              d: plan.rodD, ...range, w: plan.stripW, perTurn: plan.perTurn, turns: plan.turns,
            }) }}
          </p>
          <p>{{ sheetT(plan.rtl ? "scytale.sheet.how" : "scytale.sheet.howLtr") }}</p>
          <p>{{ sheetT("scytale.sheet.grid") }}</p>
          <table class="key-grid">
            <tr v-for="(row, r) in plan.grid" :key="r">
              <td v-for="(cell, c) in row" :key="c" :class="{ filler: cell.filler }">{{ cell.char }}</td>
            </tr>
          </table>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 70px !important;
}
.hint {
  margin-top: -8px;
}
.per-turn-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.auto-check {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 400;
  font-size: 12px;
}
input:disabled {
  background: #f5efe9;
  color: var(--muted);
}
.strip,
.piece-label,
.rod,
.rod-tab,
.rod-title,
.key {
  position: absolute;
}
.strip {
  border: 0.5pt solid #000;
}
.strip-letter {
  position: absolute;
  left: 0;
  right: 0;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  color: #000;
}
.piece-label {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  font-size: 6.5pt;
  line-height: 1.15;
  color: #444;
  text-align: center;
  padding-bottom: 0.8mm;
  white-space: nowrap;
}
.piece-label.bottom {
  justify-content: flex-start;
  padding: 0;
}
.piece-label strong {
  color: #000;
}
.rod-title {
  top: 6mm;
  left: 8mm;
  right: 8mm;
  display: flex;
  flex-direction: column;
  gap: 1.5mm;
  font-size: 10pt;
  text-align: center;
}
.rod {
  border: 0.6pt solid #000;
}
.rod-tab {
  border: 0.6pt dashed #000;
  border-inline-start: none;
  background: repeating-linear-gradient(45deg, #fff 0 2mm, #e5e7eb 2mm 3mm);
  display: flex;
  align-items: center;
  justify-content: center;
}
.rod-tab span {
  writing-mode: vertical-rl;
  font-size: 8pt;
  color: #444;
}
.key {
  left: 4mm;
  right: 4mm;
  display: flex;
  flex-direction: column;
  gap: 3mm;
  font-size: 10.5pt;
  line-height: 1.5;
  font-family: "Heebo", Arial, sans-serif;
}
.key-message {
  font-weight: 700;
  font-size: 13pt;
}
.key-grid {
  border-collapse: collapse;
  align-self: flex-start;
}
.key-grid td {
  border: 0.5pt solid #555;
  width: 7mm;
  height: 7mm;
  text-align: center;
  font-weight: 700;
}
.key-grid td.filler {
  color: #9ca3af;
}
</style>
