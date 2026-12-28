<script setup>
import { computed, ref } from "vue";
import { Maximize2 } from "lucide-vue-next";
import "./messages.js";
import "../jigsaw/messages.js"; // its problem messages (piece size)
import PrintSheet from "../../components/PrintSheet.vue";
import RouteArt from "./RouteArt.vue";
import RouteEditor from "./RouteEditor.vue";
import JigsawArt from "../jigsaw/JigsawArt.vue";
import { planJigsaw } from "../jigsaw/jigsaw.js";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { fitPicture, usePicture } from "../../composables/usePicture.js";
import { SAMPLE_MAP, SAMPLE_POINTS } from "./sample.js";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { cleanPoints, routeLength } from "./routemap.js";
import PhotoNotice from "../../components/PhotoNotice.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { routeOnPaperOnly } from "./phone.js";
import { routeMapDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const COLORS = { red: "#d1121b", black: "#111111", blue: "#1747c4", orange: "#e8590c" };

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.route-map.v1", () => routeMapDefaults(lang.value));

usePageSize(() => s.paper, () => s.landscape);

const { image, size: imageSize, notSaved: imageNotSaved, pick: pickImage, isSample } = usePicture(
  props.settingsKey ? `${props.settingsKey}.image` : "outdoorescape.route-map.image",
  { sample: SAMPLE_MAP },
);
// The sample map comes with its own route, until one is drawn on it.
const sampleRoute = computed(() => isSample.value && !cleanPoints(s.points).length);
const editPoints = computed(() => (sampleRoute.value ? SAMPLE_POINTS : s.points));
const hasMap = computed(() => !!image.value && !!imageSize.value);
const aspect = computed(() => (imageSize.value ? imageSize.value.w / imageSize.value.h : 1));

const setPoints = (pts) => (s.points = cleanPoints(pts));
// Drawing on a map as large as the window allows.
const big = ref(null);
const openBig = () => big.value?.showModal();
const undo = () => (s.points = cleanPoints(s.points).slice(0, -1));
const clear = () => (s.points = []);
const points = computed(() => (sampleRoute.value ? SAMPLE_POINTS : cleanPoints(input.points)));

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const text = computed(() => `${input.title}${input.note}`);
const rtl = computed(() => (text.value.trim() ? /[\u0590-\u05FF]/.test(text.value) : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetCode = computed(() => (rtl.value ? "he" : text.value.trim() ? sheetLang(text.value, lang.value) : lang.value));
const sheetT = (key, params) => tIn(sheetCode.value, key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const textPt = computed(() => frame.value.maxPt);
const lineMm = computed(() => textPt.value * PT_TO_MM * 1.5);
const note = computed(() => input.note.trim());
// Apart: the map on paper with no route, and the route alone on a page for
// transparency film, laid over the map with the + marks in the corners.
const apart = computed(() => !!input.apart);
const cut = computed(() => !apart.value && (parseInt(input.rows, 10) || 1) * (parseInt(input.cols, 10) || 1) > 1);

// The map as large as fits below the title and above the note.
const mapTop = computed(() => (input.title.trim() ? titleMm.value + frame.value.mark + 3 : frame.value.mark + 2));
const area = computed(() => {
  const f = frame.value;
  const below = (note.value ? 3 * lineMm.value + 3 : 0) + f.mark + 1;
  const size = fitPicture(imageSize.value, f.frameW - 2 * f.mark, f.frameH - mapTop.value - below);
  return { ...size, x: (f.frameW - size.w) / 2, y: mapTop.value };
});

const plan = computed(() =>
  planJigsaw({
    width: area.value.w,
    height: area.value.h,
    rows: input.rows,
    cols: input.cols,
    tabs: input.tabs,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);

const art = computed(() => ({
  width: area.value.w,
  height: area.value.h,
  image: image.value,
  points: points.value,
  lineStyle: input.lineStyle,
  color: COLORS[input.color] || COLORS.red,
  smooth: input.smooth,
  numbers: input.numbers,
  startLabel: input.startLabel ? sheetT("rm.sheet.start") : "",
  north: input.north,
  northAngle: parseFloat(input.northAngle) || 0,
  northLetter: sheetT("rm.sheet.north"),
}));

// The answer key: the whole map, smaller, below a few lines of notes.
const keyTop = computed(() => titleMm.value + frame.value.mark + 3);
const keyScale = computed(() => {
  const f = frame.value;
  const notes = (cut.value ? 3 : 2) * lineMm.value + 6;
  return Math.min(1, (f.frameW - 2 * f.mark) / area.value.w, (f.frameH - keyTop.value - notes - f.mark) / area.value.h);
});

const problems = computed(() => {
  const list = [];
  if (!image.value) list.push({ level: "error", code: "rm-no-map" });
  if (!hasMap.value) return list;
  if (points.value.length < 2) list.push({ level: "error", code: "rm-few-points" });
  if (cut.value) list.push(...plan.value.problems.filter((p) => p.code !== "jigsaw-one-piece"));
  if (imageNotSaved.value) list.push({ level: "warning", code: "rm-not-saved" });
  return list;
});
const ok = computed(() => hasMap.value && !problems.value.some((p) => p.level === "error"));
const lengthMm = computed(() => routeLength(points.value, area.value.w, area.value.h));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("rm.title") }}</h1>
        <p class="sub">{{ t("rm.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="rm-image">{{ t("rm.map") }}</label>
        <input id="rm-image" type="file" accept="image/*" @change="pickImage" />
        <p v-if="isSample" class="hint">{{ t("rm.sample") }}</p>
        <PhotoNotice />
      </div>

      <div v-if="hasMap">
        <RouteEditor :image="image" :aspect="aspect" :points="editPoints" :smooth="s.smooth" @update="setPoints" />
        <p class="hint">{{ t("rm.editHint") }}</p>
        <div class="buttons small">
          <button class="primary" @click="openBig"><Maximize2 :size="15" aria-hidden="true" /> {{ t("rm.bigger") }}</button>
          <button @click="undo" :disabled="!s.points.length">{{ t("rm.undo") }}</button>
          <button @click="clear" :disabled="!s.points.length">{{ t("rm.clear") }}</button>
          <span class="count">{{ t("rm.points", { n: s.points.length }) }}</span>
        </div>
        <dialog ref="big" class="big-map" :aria-label="t('rm.bigger')">
          <div class="big-bar">
            <b>{{ t("rm.title") }}</b>
            <span class="count">{{ t("rm.points", { n: s.points.length }) }}</span>
            <span class="spacer" />
            <button @click="undo" :disabled="!s.points.length">{{ t("rm.undo") }}</button>
            <button @click="clear" :disabled="!s.points.length">{{ t("rm.clear") }}</button>
            <button class="primary" @click="big.close()">{{ t("rm.done") }}</button>
          </div>
          <div class="big-area" :style="{ width: `min(94vw - 32px, (100vh - 190px) * ${aspect})` }">
            <RouteEditor :image="image" :aspect="aspect" :points="editPoints" :smooth="s.smooth" @update="setPoints" />
          </div>
          <p class="hint">{{ t("rm.editHint") }}</p>
        </dialog>
      </div>

      <div class="row">
        <div>
          <label for="rm-style">{{ t("rm.lineStyle") }}</label>
          <select id="rm-style" v-model="s.lineStyle">
            <option value="dashed">{{ t("rm.dashed") }}</option>
            <option value="dotted">{{ t("rm.dotted") }}</option>
            <option value="solid">{{ t("rm.solid") }}</option>
          </select>
        </div>
        <div>
          <label for="rm-color">{{ t("rm.color") }}</label>
          <select id="rm-color" v-model="s.color">
            <option v-for="(_, c) in COLORS" :key="c" :value="c">{{ t("rm.color." + c) }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="rm-title">{{ t("rm.sheetTitle") }}</label>
        <input id="rm-title" type="text" dir="auto" v-model="s.title" :placeholder="t('rm.optional')" />
      </div>
      <div>
        <label for="rm-note">{{ t("rm.note") }}</label>
        <textarea id="rm-note" class="short" dir="auto" v-model="s.note" :placeholder="t('rm.optional')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.apart" /> {{ t("rm.apart") }}</label>
      </div>
      <p class="hint">{{ t("rm.apartHint") }}</p>

      <div v-if="!s.apart" class="row">
        <div>
          <label for="rm-rows">{{ t("rm.rows") }}</label>
          <input id="rm-rows" type="number" min="1" max="8" step="1" v-model.number="s.rows" />
        </div>
        <div>
          <label for="rm-cols">{{ t("rm.cols") }}</label>
          <input id="rm-cols" type="number" min="1" max="8" step="1" v-model.number="s.cols" />
        </div>
        <div>
          <label for="rm-labels">{{ t("rm.labels") }}</label>
          <select id="rm-labels" v-model="s.labels" :disabled="(s.rows || 1) * (s.cols || 1) < 2">
            <option value="back">{{ t("rm.labelsBack") }}</option>
            <option value="front">{{ t("rm.labelsFront") }}</option>
            <option value="none">{{ t("rm.labelsNone") }}</option>
          </select>
        </div>
      </div>
      <p v-if="!s.apart" class="hint">{{ t("rm.piecesHint") }}</p>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="rm-paper">{{ t("rm.paper") }}</label>
          <select id="rm-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div>
          <label for="rm-north">{{ t("rm.northAngle") }}</label>
          <input id="rm-north" type="number" min="-180" max="180" step="5" v-model.number="s.northAngle" :disabled="!s.north" />
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.smooth" /> {{ t("rm.smooth") }}</label>
        <label><input type="checkbox" v-model="s.numbers" /> {{ t("rm.numbers") }}</label>
        <label><input type="checkbox" v-model="s.startLabel" /> {{ t("rm.startLabel") }}</label>
        <label><input type="checkbox" v-model="s.north" /> {{ t("rm.north") }}</label>
        <label v-if="(s.rows || 1) * (s.cols || 1) > 1"><input type="checkbox" v-model="s.tabs" /> {{ t("rm.tabs") }}</label>
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("rm.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("rm.answerKey") }}</label>
        <PhoneOption :settings="s" :note="routeOnPaperOnly(s) ? t('rm.phoneNote.' + routeOnPaperOnly(s)) : ''" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="cut" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">
          {{ t("rm.summary", { n: points.length, w: area.w.toFixed(0), h: area.h.toFixed(0), len: (lengthMm / 10).toFixed(0) }) }}
          <template v-if="cut">{{ t("rm.summaryPieces", { n: plan.pieces.length }) }}</template>
        </p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t(apart ? "rm.printTipApart" : cut && input.labels === "back" ? "rm.printTipBack" : "rm.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :marks="apart || (cut && input.labels === 'back')" :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('rm.pageMap')">
        <div class="place" :style="{ left: mm(area.x), top: mm(area.y) }">
          <RouteArt
            :data-fig="points.length > 1 ? 'route' : null"
            v-bind="art" :points="apart ? [] : art.points"
            :cuts="cut ? plan.cuts : ''" :pieces="cut && input.labels === 'front' ? plan.pieces : []"
          />
        </div>
        <p
          v-if="note" class="note"
          :style="{ top: mm(area.y + area.h + 3), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }"
        >{{ note }}</p>
      </PrintSheet>

      <!-- Apart: the route alone, where it lies on the map, for transparency film -->
      <PrintSheet v-if="apart" film marks :geo="frame" :dir="sheetDir" :label="t('rm.pageFilm')">
        <div class="place film-edge" :style="{ left: mm(area.x), top: mm(area.y), width: mm(area.w), height: mm(area.h) }">
          <RouteArt v-bind="art" image="" :north="false" />
        </div>
      </PrintSheet>

      <!-- The back of the map: each piece's number where it will be, seen from behind -->
      <PrintSheet v-if="cut && input.labels === 'back'" marks :geo="frame" :dir="sheetDir" :label="t('rm.pageBack')">
        <div class="place" :style="{ left: mm(frame.frameW - area.x - area.w), top: mm(area.y) }">
          <JigsawArt :width="area.w" :height="area.h" :plan="plan" labels="big" cut-style="light" mirror />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('rm.sheet.keyTitle')" :label="t('rm.pageKey')"
      >
        <div class="key" :style="{ top: mm(keyTop), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p>{{ sheetT("rm.sheet.keyHow", { n: points.length }) }}</p>
          <p v-if="cut">{{ sheetT(input.labels === "none" ? "rm.sheet.keyPieces" : "rm.sheet.keyPiecesNumbered", { n: plan.pieces.length, rows: plan.rows, cols: plan.cols }) }}</p>
          <RouteArt
            v-bind="art" :scale="keyScale" class="key-art"
            :cuts="cut ? plan.cuts : ''" :pieces="cut && input.labels !== 'none' ? plan.pieces : []"
          />
        </div>
      </PrintSheet>
    </main>
    <main class="pages" v-else>
      <div class="placeholder">
        <p class="big">⌇</p>
        <p>{{ t(hasMap ? "rm.placeholderPoints" : "rm.placeholder") }}</p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 60px !important;
}
.hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
}
.buttons.small {
  margin-top: 8px;
  align-items: center;
}
.big-map {
  width: auto;
  max-width: 96vw;
  max-height: 96vh;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-card, #fff);
}
.big-map::backdrop {
  background: rgb(0 0 0 / 0.55);
}
.big-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.big-bar .spacer {
  flex: 1;
}
.big-area {
  margin: 0 auto;
}
.big-map .hint {
  max-width: 80ch;
}
@media (max-width: 600px) {
  .big-bar b,
  .big-bar .count {
    display: none;
  }
}
.count {
  font-size: 12px;
  color: var(--muted);
}
.place,
.note,
.key {
  position: absolute;
}
.note {
  margin: 0;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  line-height: 1.5;
}
.film-edge {
  box-sizing: border-box;
  outline: 0.2mm dashed #999;
  line-height: 0;
}
.key {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2mm;
  font-family: "Heebo", Arial, sans-serif;
}
.key p {
  margin: 0;
  align-self: stretch;
}
.key-art {
  margin-top: 1mm;
}
.placeholder {
  margin-top: 80px;
  max-width: 420px;
  text-align: center;
  color: var(--muted);
  line-height: 1.6;
}
.placeholder .big {
  font-size: 64px;
  line-height: 1;
  margin-bottom: 12px;
}
</style>
