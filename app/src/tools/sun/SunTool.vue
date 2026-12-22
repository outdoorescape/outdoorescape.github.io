<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import SunCard from "./SunCard.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { compassPoint, parseLatLon } from "../route/geo.js";
import { formatTime } from "./solar.js";
import { MAX_ERROR, planSun } from "./sun.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const blankClue = () => ({ time: "10:00", mode: "bearing", bearing: "", fromCoord: "", toCoord: "", distance: "", notes: "" });

const NOTES = {
  he: ["עד העץ הבודד", "עד הסלע האדום", ""],
  en: ["to the lone tree", "to the red rock", ""],
};

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.sun.v1", () => {
  const date = today();
  const month = Number(date.slice(5, 7));
  const notes = NOTES[lang.value];
  return {
    place: "29.79, 34.99",
    date,
    utcOffset: month >= 4 && month <= 10 ? 3 : 2,
    stepCm: 70,
    clues: [
      { ...blankClue(), time: "09:30", bearing: "320", distance: "60", notes: notes[0] },
      { ...blankClue(), time: "10:00", bearing: "45", distance: "80", notes: notes[1] },
      { ...blankClue(), time: "10:30", bearing: "160", distance: "40", notes: notes[2] },
    ],
    title: "",
    showSteps: true,
    showMetres: false,
    showWindow: false,
    showPicture: true,
    paper: "A6",
    answerKey: true,
    phone: false,
  };
});

usePageSize(() => s.paper);

const place = computed(() => parseLatLon(input.place));
const stepCm = computed(() => Math.max(1, parseFloat(input.stepCm) || 70));
const plan = computed(() =>
  planSun({
    lat: place.value ? place.value.lat : NaN,
    lon: place.value ? place.value.lon : NaN,
    date: input.date,
    utcOffset: input.utcOffset,
    clues: input.clues,
    stepCm: stepCm.value,
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

const contentText = computed(() => [input.title, ...input.clues.map((c) => c.notes)].join(" "));
const code = computed(() => (/[\u0590-\u05FF]/.test(contentText.value) ? "he" : /[A-Za-z]/.test(contentText.value) ? "en" : lang.value));
const sheetDir = computed(() => (code.value === "he" ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(code.value, key, params);

const opts = computed(() => ({
  title: input.title.trim(),
  showSteps: input.showSteps,
  showMetres: input.showMetres,
  showWindow: input.showWindow,
  showPicture: input.showPicture,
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
  for (let i = 0; i < plan.value.clues.length; i += per) out.push(plan.value.clues.slice(i, i + per));
  return out;
});

const keyFrame = computed(() => sheetGeometry("A4"));
const keyTop = computed(() => keyFrame.value.titlePt * PT_TO_MM * 1.9 + keyFrame.value.mark + 3);
const KEY_ROWS = 12;
const keyPages = computed(() => {
  const out = [];
  for (let i = 0; i < plan.value.clues.length; i += KEY_ROWS) out.push(plan.value.clues.slice(i, i + KEY_ROWS));
  return out;
});
const deg = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}°`;
const offsetText = computed(() => {
  const o = parseFloat(input.utcOffset) || 0;
  return `${o >= 0 ? "+" : "−"}${Math.abs(o)}`;
});

// Left-to-right isolation for numbers and times inside Hebrew text.
const ltr = (text) => `\u2066${text}\u2069`;

// The panel's line under each clue.
const panelClue = (i) => plan.value.clues[i];

function addClue() {
  const last = s.clues[s.clues.length - 1];
  const next = blankClue();
  if (last?.time) {
    const [h, m] = last.time.split(":").map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) next.time = formatTime(h * 60 + m + 30);
  }
  s.clues.push(next);
}
function removeClue(i) {
  s.clues.splice(i, 1);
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
        <h1>{{ t("sun.title") }}</h1>
        <p class="sub">{{ t("sun.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="sun-place">{{ t("sun.place") }}</label>
        <input id="sun-place" type="text" dir="ltr" v-model="s.place" />
        <p class="hint">{{ t("sun.placeHint") }}</p>
      </div>

      <div class="row">
        <div>
          <label for="sun-date">{{ t("sun.date") }}</label>
          <input id="sun-date" type="date" v-model="s.date" />
        </div>
        <div>
          <label for="sun-offset">{{ t("sun.offset") }}</label>
          <input id="sun-offset" type="number" step="0.5" min="-12" max="14" v-model="s.utcOffset" dir="ltr" />
        </div>
      </div>
      <p class="hint">{{ t("sun.offsetHint") }}</p>

      <div class="clues">
        <label>{{ t("sun.clues") }}</label>
        <div v-for="(clue, i) in s.clues" :key="i" class="clue">
          <div class="clue-head">
            <strong>{{ t("sun.clue", { n: i + 1 }) }}</strong>
            <button type="button" class="small" @click="removeClue(i)" :title="t('sun.remove')">✕</button>
          </div>
          <div class="row">
            <div>
              <label :for="`sun-t-${i}`">{{ t("sun.time") }}</label>
              <input :id="`sun-t-${i}`" type="time" v-model="clue.time" />
            </div>
            <div>
              <label :for="`sun-m-${i}`">{{ t("sun.mode") }}</label>
              <select :id="`sun-m-${i}`" v-model="clue.mode">
                <option value="bearing">{{ t("sun.modeBearing") }}</option>
                <option value="coords">{{ t("sun.modeCoords") }}</option>
              </select>
            </div>
          </div>
          <div v-if="clue.mode === 'coords'" class="row">
            <div>
              <label :for="`sun-f-${i}`">{{ t("sun.fromCoord") }}</label>
              <input :id="`sun-f-${i}`" type="text" dir="ltr" v-model="clue.fromCoord" :placeholder="t('sun.coordHint')" />
            </div>
            <div>
              <label :for="`sun-to-${i}`">{{ t("sun.toCoord") }}</label>
              <input :id="`sun-to-${i}`" type="text" dir="ltr" v-model="clue.toCoord" :placeholder="t('sun.coordHint')" />
            </div>
          </div>
          <div class="row">
            <div v-if="clue.mode !== 'coords'">
              <label :for="`sun-b-${i}`">{{ t("sun.bearing") }}</label>
              <input :id="`sun-b-${i}`" type="number" min="0" max="360" step="1" v-model="clue.bearing" />
            </div>
            <div>
              <label :for="`sun-d-${i}`">{{ t("sun.distance") }}</label>
              <input
                :id="`sun-d-${i}`" type="number" min="1" step="1" v-model="clue.distance"
                :placeholder="clue.mode === 'coords' ? t('sun.distanceAuto') : ''"
              />
            </div>
          </div>
          <div>
            <label :for="`sun-n-${i}`">{{ t("sun.notes") }}</label>
            <input :id="`sun-n-${i}`" type="text" dir="auto" v-model="clue.notes" :placeholder="t('sun.notesPlaceholder')" />
          </div>
          <template v-if="panelClue(i)?.ok">
            <p v-if="panelClue(i).altitude <= 0" class="computed bad">{{ t("sun.below") }}</p>
            <template v-else>
              <p class="computed">
                {{ t("sun.computed", {
                  az: ltr(Math.round(panelClue(i).azimuth) + "°"), alt: ltr(Math.round(panelClue(i).altitude) + "°"),
                  from: ltr(formatTime(panelClue(i).window.start)), to: ltr(formatTime(panelClue(i).window.end)),
                }) }}
              </p>
              <p class="computed preview">
                → {{ tIn(lang, `sun.sheet.${panelClue(i).instruction.kind}`, panelClue(i).instruction) }}
              </p>
            </template>
          </template>
        </div>
        <button type="button" @click="addClue">{{ t("sun.addClue") }}</button>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="sun-step">{{ t("sun.stepCm") }}</label>
          <input id="sun-step" type="number" step="1" min="20" max="200" v-model="s.stepCm" />
        </div>
        <div>
          <label for="sun-paper">{{ t("sun.paper") }}</label>
          <select id="sun-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="sun-title">{{ t("sun.cardTitle") }}</label>
        <input id="sun-title" type="text" dir="auto" v-model="s.title" :placeholder="t('sun.cardTitlePlaceholder')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.showPicture" /> {{ t("sun.showPicture") }}</label>
        <label><input type="checkbox" v-model="s.showSteps" /> {{ t("sun.showSteps") }}</label>
        <label><input type="checkbox" v-model="s.showMetres" /> {{ t("sun.showMetres") }}</label>
        <label><input type="checkbox" v-model="s.showWindow" /> {{ t("sun.showWindow") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("sun.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("sun.summary", { n: plan.clues.length, noon: ltr(formatTime(plan.noon)) }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("sun.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="(group, g) in cardSheets" :key="g"
        :geo="frame" :dir="sheetDir" :label="g === 0 ? t('sun.pageCards', { n: plan.clues.length }) : ''"
      >
        <template v-for="(clue, k) in group" :key="clue.index">
          <div class="card-place" :style="{ top: mm(frame.mark + k * (cardBox.h + cardBox.gap)), left: mm(frame.mark) }">
            <SunCard :clue="clue" :w="cardBox.w" :h="cardBox.h" :pt="cardBox.pt" :opts="opts" :code="code" />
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
          :geo="keyFrame" :dir="sheetDir" :title="sheetT('sun.sheet.keyTitle')" :label="p === 0 ? t('sun.pageKey') : ''"
        >
          <div class="key" :style="{ top: mm(keyTop), left: mm(keyFrame.mark), right: mm(keyFrame.mark) }">
            <p>
              {{ sheetT("sun.sheet.keyPlace", { pos: ltr(`${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`), date: ltr(input.date), offset: ltr(offsetText) }) }}
              · {{ sheetT("sun.sheet.keyNoon", { noon: ltr(formatTime(plan.noon)) }) }}
            </p>
            <table>
              <thead>
                <tr>
                  <th>{{ sheetT("sun.sheet.colN") }}</th>
                  <th>{{ sheetT("sun.sheet.colTime") }}</th>
                  <th>{{ sheetT("sun.sheet.colTarget") }}</th>
                  <th>{{ sheetT("sun.sheet.colSun") }}</th>
                  <th>{{ sheetT("sun.sheet.colShadow") }}</th>
                  <th>{{ sheetT("sun.sheet.colWords") }}</th>
                  <th>{{ sheetT("sun.sheet.colWindow") }}</th>
                  <th>{{ sheetT("sun.sheet.colDist") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in rows" :key="c.index">
                  <td>{{ c.n }}</td>
                  <td class="num"><bdi>{{ c.timeText }}</bdi></td>
                  <td class="num"><bdi>{{ deg(c.target) }}</bdi> <span class="muted">{{ compassPoint(c.target, "en") }}</span></td>
                  <td class="num"><bdi>{{ deg(c.azimuth) }} / {{ deg(c.altitude) }}</bdi></td>
                  <td class="num"><bdi>{{ deg(c.shadow) }}</bdi></td>
                  <td>
                    {{ sheetT(`sun.sheet.${c.instruction.kind}`, c.instruction) }}
                    <div v-if="c.warnings.length" class="warn">{{ c.warnings.map((w) => sheetT(`sun.sheet.warn.${w}`)).join(", ") }}</div>
                  </td>
                  <td class="num">
                    <template v-if="c.window">{{ ltr(`${formatTime(c.window.start)}–${formatTime(c.window.end)}`) }}</template>
                    <div class="muted">{{ sheetT("sun.sheet.drift", { d: Math.round(c.drift) }) }}</div>
                  </td>
                  <td class="num">
                    <template v-if="Number.isFinite(c.distance)">{{ sheetT("sun.sheet.metres", { m: Math.round(c.distance) }) }}<div class="muted">{{ sheetT("sun.sheet.steps", { n: c.steps }) }}</div></template>
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="muted">{{ sheetT("sun.sheet.keyHow", { err: MAX_ERROR }) }}</p>
          </div>
        </PrintSheet>
      </template>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.45;
}
.row + .hint {
  margin-top: -8px;
}
.clues {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.clue {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.clue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}
button.small {
  padding: 2px 7px;
  font-size: 12px;
}
.computed {
  font-size: 12px;
  color: var(--muted);
  margin: 0;
}
.computed.preview {
  color: inherit;
  font-weight: 600;
}
.computed.bad {
  color: var(--err);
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
  font-size: 9.5pt;
  display: flex;
  flex-direction: column;
  gap: 3mm;
}
.key p {
  margin: 0;
}
table {
  border-collapse: collapse;
  width: 100%;
}
th,
td {
  border: 0.5pt solid #888;
  padding: 1.2mm 1.4mm;
  text-align: start;
  vertical-align: top;
}
th {
  background: #eee;
  font-size: 0.9em;
}
td.num {
  white-space: nowrap;
}
.muted {
  color: #666;
  font-size: 0.9em;
}
.warn {
  color: #a15c00;
  font-size: 0.85em;
  margin-top: 0.8mm;
}
</style>
