<script setup>
import { computed, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import RouteCard from "./RouteCard.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { compassPoint, formatLatLon, maskDigits, planRoute, stepsFor } from "./geo.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const blankLeg = () => ({
  from: "", to: "", mode: "coords", fromCoord: "", toCoord: "", bearing: "", distance: "", notes: "", hidden: [], clues: {},
});

const DEFAULTS = {
  he: {
    names: ["החניון", "סלע הצב", "עץ השיטה", "המטמון"],
    notes: ["הולכים לאורך השביל המסומן בכחול.", "עוברים בין שני סלעים גדולים.", "מחפשים ערימת אבנים."],
    clue: "הספרה הראשונה בקוד המנעול בתחנה 2",
    clue2: "מספר העצים ליד התחנה",
  },
  en: {
    names: ["Car park", "Turtle rock", "Acacia tree", "The cache"],
    notes: ["Follow the blue-marked trail.", "Pass between two big boulders.", "Look for a cairn."],
    clue: "first digit of station 2's lock code",
    clue2: "number of trees by the station",
  },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.route.v1", () => {
  const d = DEFAULTS[lang.value];
  return {
    legs: [
      { ...blankLeg(), from: d.names[0], to: d.names[1], fromCoord: "29.78700, 34.99020", toCoord: "29.78812, 34.98935", notes: d.notes[0] },
      { ...blankLeg(), to: d.names[2], toCoord: "29.78890, 34.99110", notes: d.notes[1], hidden: [4, 11], clues: { 4: d.clue, 11: d.clue2 } },
      { ...blankLeg(), to: d.names[3], mode: "manual", bearing: "200", distance: "60", notes: d.notes[2] },
    ],
    title: "",
    coordFormat: "dd",
    stepCm: 70,
    declination: 4.5,
    bearingKind: "magnetic",
    showRose: true,
    showBearing: true,
    showDistance: true,
    showSteps: true,
    showCoords: true,
    chain: true,
    showPacing: true,
    paper: "A6",
    answerKey: true,
    phone: false,
  };
});

usePageSize(() => s.paper);

// Hidden digits count positions in the printed text, so a new format starts afresh.
watch(
  () => s.coordFormat,
  () => s.legs.forEach((l) => Object.assign(l, { hidden: [], clues: {} })),
);

const stepCm = computed(() => Math.max(1, parseFloat(input.stepCm) || 70));
const declination = computed(() => parseFloat(input.declination) || 0);
const plan = computed(() => planRoute({ legs: input.legs, declination: declination.value, stepCm: stepCm.value }));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

// Printed sheets follow the language the names and notes are written in.
const contentText = computed(() => [input.title, ...input.legs.flatMap((l) => [l.from, l.to, l.notes])].join(" "));
const code = computed(() => (/[\u0590-\u05FF]/.test(contentText.value) ? "he" : /[A-Za-z]/.test(contentText.value) ? "en" : lang.value));
const sheetDir = computed(() => (code.value === "he" ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(code.value, key, params);

const opts = computed(() => ({
  title: input.title.trim(),
  coordFormat: input.coordFormat,
  stepCm: stepCm.value,
  bearingKind: input.bearingKind,
  showRose: input.showRose,
  showBearing: input.showBearing,
  showDistance: input.showDistance,
  showSteps: input.showSteps,
  showCoords: input.showCoords,
  chain: input.chain,
  showPacing: input.showPacing,
}));

// Two cards on an A4 sheet, one on A5 or A6 (which print several to an A4 page).
const frame = computed(() => sheetGeometry(input.paper));
const cardBox = computed(() => {
  const f = frame.value;
  const perSheet = f.paper === "A4" ? 2 : 1;
  const gap = perSheet > 1 ? 12 : 0;
  const w = f.frameW - 2 * f.mark;
  const h = (f.frameH - 2 * f.mark - gap * (perSheet - 1)) / perSheet;
  return { perSheet, gap, w, h, pt: f.paper === "A4" ? 14 : f.maxPt };
});
const cardSheets = computed(() => {
  const per = cardBox.value.perSheet;
  const out = [];
  for (let i = 0; i < plan.value.legs.length; i += per) out.push(plan.value.legs.slice(i, i + per));
  return out;
});

// The answer key, always on A4 so the table has room.
const keyFrame = computed(() => sheetGeometry("A4"));
const keyTop = computed(() => keyFrame.value.titlePt * PT_TO_MM * 1.9 + keyFrame.value.mark + 3);
const KEY_ROWS = 12;
const keyPages = computed(() => {
  const out = [];
  for (let i = 0; i < plan.value.legs.length; i += KEY_ROWS) out.push(plan.value.legs.slice(i, i + KEY_ROWS));
  return out.length ? out : [[]];
});
const chainRows = computed(() =>
  plan.value.legs
    .filter((l) => l.b && l.hidden.length && input.showCoords && input.chain)
    .map((l) => ({ leg: l, letters: maskDigits(formatLatLon(l.b, input.coordFormat), l.hidden).letters })),
);
const pacing = computed(() => [10, 20, 50, 100, 200].map((m) => ({ m, n: stepsFor(m, stepCm.value) })));
const fmt = (p) => (p ? formatLatLon(p, input.coordFormat) : "");
const deg = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}°`;

const totalM = computed(() => Math.round(plan.value.legs.reduce((sum, l) => sum + (Number.isFinite(l.distance) ? l.distance : 0), 0)));

// Panel helpers for the coordinate chain.
const panelLeg = (i) => plan.value.legs[i];
const panelMask = (i) => {
  const l = panelLeg(i);
  return l?.b ? maskDigits(formatLatLon(l.b, s.coordFormat), s.legs[i].hidden) : null;
};
function toggleDigit(i, ordinal) {
  const leg = s.legs[i];
  leg.hidden = leg.hidden.includes(ordinal) ? leg.hidden.filter((o) => o !== ordinal) : [...leg.hidden, ordinal].sort((a, b) => a - b);
}
function addLeg() {
  s.legs.push(blankLeg());
}
function removeLeg(i) {
  s.legs.splice(i, 1);
}
function moveUp(i) {
  if (i > 0) s.legs.splice(i - 1, 2, s.legs[i], s.legs[i - 1]);
}

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("route.title") }}</h1>
        <p class="sub">{{ t("route.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="legs">
        <label>{{ t("route.legs") }}</label>
        <div v-for="(leg, i) in s.legs" :key="i" class="leg">
          <div class="leg-head">
            <strong>{{ t("route.leg", { n: i + 1 }) }}</strong>
            <span v-if="panelLeg(i) && Number.isFinite(panelLeg(i).bearing) && Number.isFinite(panelLeg(i).distance)" class="computed">
              {{ t("route.computed", { bearing: `\u2066${Math.round(panelLeg(i).bearing)}°\u2069`, point: compassPoint(panelLeg(i).bearing, lang), distance: Math.round(panelLeg(i).distance) }) }}
            </span>
            <span class="leg-buttons">
              <button v-if="i > 0" type="button" class="small" @click="moveUp(i)" :title="t('route.up')">▲</button>
              <button type="button" class="small" @click="removeLeg(i)" :title="t('route.remove')">✕</button>
            </span>
          </div>
          <div class="row">
            <div>
              <label :for="`rt-from-${i}`">{{ t("route.from") }}</label>
              <input :id="`rt-from-${i}`" type="text" dir="auto" v-model="leg.from" :placeholder="i > 0 ? t('route.fromPlaceholder') : ''" />
            </div>
            <div>
              <label :for="`rt-to-${i}`">{{ t("route.to") }}</label>
              <input :id="`rt-to-${i}`" type="text" dir="auto" v-model="leg.to" />
            </div>
          </div>
          <div>
            <label :for="`rt-mode-${i}`">{{ t("route.mode") }}</label>
            <select :id="`rt-mode-${i}`" v-model="leg.mode">
              <option value="coords">{{ t("route.modeCoords") }}</option>
              <option value="manual">{{ t("route.modeManual") }}</option>
            </select>
          </div>
          <template v-if="leg.mode !== 'manual'">
            <div>
              <label :for="`rt-fc-${i}`">{{ t("route.fromCoord") }}</label>
              <input :id="`rt-fc-${i}`" type="text" dir="ltr" v-model="leg.fromCoord" :placeholder="i > 0 ? t('route.fromPlaceholder') : t('route.coordHint')" />
            </div>
            <div>
              <label :for="`rt-tc-${i}`">{{ t("route.toCoord") }}</label>
              <input :id="`rt-tc-${i}`" type="text" dir="ltr" v-model="leg.toCoord" :placeholder="t('route.coordHint')" />
            </div>
            <div v-if="s.showCoords && s.chain" class="chain">
              <template v-if="panelMask(i)">
                <div class="digits" dir="ltr">
                  <template v-for="(p, k) in panelMask(i).parts" :key="k">
                    <button
                      v-if="p.ordinal !== null" type="button" class="digit" :class="{ on: p.letter }"
                      @click="toggleDigit(i, p.ordinal)"
                    >{{ p.letter || p.ch }}</button>
                    <span v-else class="sep">{{ p.ch }}</span>
                  </template>
                </div>
                <div v-for="l in panelMask(i).letters" :key="l.ordinal" class="clue-row">
                  <span class="clue-letter">{{ t("route.chainLabel", { letter: l.letter }) }} <bdi>{{ l.digit }}</bdi></span>
                  <input type="text" dir="auto" v-model="leg.clues[l.ordinal]" :placeholder="t('route.chainPlaceholder')" />
                </div>
              </template>
              <p v-else class="hint">{{ t("route.chainNone") }}</p>
            </div>
          </template>
          <div v-else class="row">
            <div>
              <label :for="`rt-b-${i}`">{{ t("route.bearing") }}</label>
              <input :id="`rt-b-${i}`" type="number" min="0" max="360" step="1" v-model="leg.bearing" />
            </div>
            <div>
              <label :for="`rt-d-${i}`">{{ t("route.distance") }}</label>
              <input :id="`rt-d-${i}`" type="number" min="1" step="1" v-model="leg.distance" />
            </div>
          </div>
          <div>
            <label :for="`rt-n-${i}`">{{ t("route.notes") }}</label>
            <input :id="`rt-n-${i}`" type="text" dir="auto" v-model="leg.notes" :placeholder="t('route.notesPlaceholder')" />
          </div>
        </div>
        <button type="button" @click="addLeg">{{ t("route.addLeg") }}</button>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.showCoords" /> {{ t("route.showCoords") }}</label>
        <label v-if="s.showCoords"><input type="checkbox" v-model="s.chain" /> {{ t("route.chain") }}</label>
      </div>
      <p v-if="s.showCoords && s.chain" class="hint">{{ t("route.chainHint") }}</p>

      <div class="row">
        <div>
          <label for="rt-format">{{ t("route.format") }}</label>
          <select id="rt-format" v-model="s.coordFormat">
            <option value="dd">{{ t("route.formatDd") }}</option>
            <option value="dm">{{ t("route.formatDm") }}</option>
          </select>
        </div>
        <div>
          <label for="rt-kind">{{ t("route.bearingKind") }}</label>
          <select id="rt-kind" v-model="s.bearingKind">
            <option value="magnetic">{{ t("route.bearingMagnetic") }}</option>
            <option value="true">{{ t("route.bearingTrue") }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="rt-decl">{{ t("route.declination") }}</label>
          <input id="rt-decl" type="number" step="0.1" min="-30" max="30" v-model="s.declination" />
        </div>
        <div>
          <label for="rt-step">{{ t("route.stepCm") }}</label>
          <input id="rt-step" type="number" step="1" min="20" max="200" v-model="s.stepCm" />
        </div>
      </div>
      <p class="hint">{{ t("route.declinationHint") }}</p>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="rt-title">{{ t("route.cardTitle") }}</label>
          <input id="rt-title" type="text" dir="auto" v-model="s.title" :placeholder="t('route.cardTitlePlaceholder')" />
        </div>
        <div>
          <label for="rt-paper">{{ t("route.paper") }}</label>
          <select id="rt-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.showRose" /> {{ t("route.showRose") }}</label>
        <label><input type="checkbox" v-model="s.showBearing" /> {{ t("route.showBearing") }}</label>
        <label><input type="checkbox" v-model="s.showDistance" /> {{ t("route.showDistance") }}</label>
        <label><input type="checkbox" v-model="s.showSteps" /> {{ t("route.showSteps") }}</label>
        <label v-if="s.showSteps"><input type="checkbox" v-model="s.showPacing" /> {{ t("route.showPacing") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("route.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("route.summary", { legs: plan.legs.length, total: totalM }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("route.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="(group, g) in cardSheets" :key="g"
        :geo="frame" :dir="sheetDir" :label="g === 0 ? t('route.pageCards', { n: plan.legs.length }) : ''"
      >
        <template v-for="(leg, k) in group" :key="leg.index">
          <div
            class="card-place"
            :style="{ top: mm(frame.mark + k * (cardBox.h + cardBox.gap)), left: mm(frame.mark) }"
          >
            <RouteCard :leg="leg" :w="cardBox.w" :h="cardBox.h" :pt="cardBox.pt" :opts="opts" :code="code" />
          </div>
          <div
            v-if="k < group.length - 1" class="cut"
            :style="{ top: mm(frame.mark + (k + 1) * cardBox.h + (k + 0.5) * cardBox.gap), left: mm(frame.mark), width: mm(cardBox.w) }"
          />
        </template>
      </PrintSheet>

      <template v-if="input.answerKey">
        <PrintSheet
          v-for="(rows, p) in keyPages" :key="`key${p}`" role="key"
          :geo="keyFrame" :dir="sheetDir" :title="sheetT('route.sheet.keyTitle')" :label="p === 0 ? t('route.pageKey') : ''"
        >
          <div class="key" :style="{ top: mm(keyTop), left: mm(keyFrame.mark), right: mm(keyFrame.mark) }">
            <table>
              <thead>
                <tr>
                  <th>{{ sheetT("route.sheet.colLeg") }}</th>
                  <th>{{ sheetT("route.sheet.colRoute") }}</th>
                  <th>{{ sheetT("route.sheet.colCoords") }}</th>
                  <th>{{ sheetT("route.sheet.colTrue") }}</th>
                  <th>{{ sheetT("route.sheet.colMag") }}</th>
                  <th>{{ sheetT("route.sheet.colDist") }}</th>
                  <th>{{ sheetT("route.sheet.colSteps") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in rows" :key="l.index">
                  <td>{{ l.n }}</td>
                  <td>{{ l.from }} {{ sheetT("route.sheet.arrow") }} {{ l.to }}</td>
                  <td v-if="l.b" class="ltr">{{ fmt(l.a) }}<br />→ {{ fmt(l.b) }}</td>
                  <td v-else class="muted">{{ sheetT("route.sheet.manual") }}</td>
                  <td class="num"><bdi>{{ deg(l.bearing) }}</bdi> <span class="muted">{{ compassPoint(l.bearing, "en") }}</span></td>
                  <td class="num"><bdi>{{ deg(l.magnetic) }}</bdi></td>
                  <td class="num"><bdi>{{ Math.round(l.distance) }}</bdi></td>
                  <td class="num"><bdi>{{ l.steps }}</bdi></td>
                </tr>
              </tbody>
            </table>

            <template v-if="p === keyPages.length - 1">
              <div v-if="chainRows.length" class="block">
                <strong>{{ sheetT("route.sheet.chainTitle") }}</strong>
                <ul>
                  <li v-for="c in chainRows" :key="c.leg.index">
                    {{ sheetT("route.sheet.leg", { n: c.leg.n }) }}:
                    <span v-for="x in c.letters" :key="x.letter" class="pair">
                      <bdi>{{ x.letter }} = {{ x.digit }}</bdi><span v-if="c.leg.clues[x.ordinal]" class="muted"> ({{ c.leg.clues[x.ordinal] }})</span>
                    </span>
                  </li>
                </ul>
              </div>
              <div class="block">
                <strong>{{ sheetT("route.sheet.pacing", { cm: stepCm }) }}</strong>
                <div class="pacing">
                  <span v-for="x in pacing" :key="x.m">{{ sheetT("route.sheet.pacingRow", x) }}</span>
                </div>
              </div>
              <p class="muted">{{ sheetT("route.sheet.keyNotes", { decl: declination, cm: stepCm }) }}</p>
            </template>
          </div>
        </PrintSheet>
      </template>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: -8px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.45;
}
.legs {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.leg {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.leg-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.leg-head .computed {
  color: var(--muted);
  font-size: 12px;
}
.leg-buttons {
  margin-inline-start: auto;
  display: flex;
  gap: 4px;
}
button.small {
  padding: 2px 7px;
  font-size: 12px;
}
.chain .hint {
  margin-top: 0;
}
.digits {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  font-family: "Courier New", monospace;
  font-weight: 700;
  margin-bottom: 6px;
}
.digit {
  min-width: 20px;
  padding: 2px 3px;
  font-family: inherit;
  font-weight: 700;
}
.digit.on {
  background: var(--accent, #2563eb);
  color: #fff;
}
.sep {
  padding: 0 1px;
}
.clue-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-size: 13px;
}
.clue-letter {
  white-space: nowrap;
  font-weight: 700;
}
.card-place,
.key,
.cut {
  position: absolute;
}
.cut {
  border-top: 0.4pt dashed #999;
}
.key {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 10pt;
  display: flex;
  flex-direction: column;
  gap: 4mm;
}
table {
  border-collapse: collapse;
  width: 100%;
}
th,
td {
  border: 0.5pt solid #888;
  padding: 1.2mm 1.6mm;
  text-align: start;
  vertical-align: top;
}
th {
  background: #eee;
  font-size: 0.9em;
}
td.ltr {
  direction: ltr;
  unicode-bidi: isolate;
  text-align: left;
  font-family: "Courier New", monospace;
  font-size: 0.9em;
  white-space: nowrap;
}
td.num {
  white-space: nowrap;
}
.muted {
  color: #666;
}
.block ul {
  margin: 1mm 0 0;
  padding-inline-start: 5mm;
}
.pair {
  margin-inline-end: 3mm;
}
.pacing {
  display: flex;
  flex-wrap: wrap;
  gap: 1mm 6mm;
  margin-top: 1mm;
}
.key p {
  margin: 0;
}
</style>
