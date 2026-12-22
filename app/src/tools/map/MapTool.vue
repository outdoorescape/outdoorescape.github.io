<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import MapGrid from "./MapGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { fitPicture, usePicture } from "../../composables/usePicture.js";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planMap } from "./map.js";
import PhotoNotice from "../../components/PhotoNotice.vue";
import PhoneOption from "../../components/PhoneOption.vue";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: "חפשו ליד הבאר" },
  en: { message: "Look by the well" },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.map.v1", () => ({
  ...DEFAULTS[lang.value],
  rows: 8,
  cols: 8,
  labels: "auto",
  fill: "full",
  reuse: false,
  picture: false,
  title: "",
  gridLines: true,
  writeLines: true,
  paper: "A4",
  landscape: false,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper, () => s.landscape);

const { image, size: imageSize, notSaved: imageNotSaved, pick: pickImage } = usePicture(props.settingsKey ? `${props.settingsKey}.image` : "outdoorescape.map.image");

const messageRtl = computed(() => /[\u0590-\u05FF]/.test(input.message));
// Columns are lettered in the message's alphabet unless chosen otherwise.
const labelKind = computed(() => (input.labels === "auto" ? (messageRtl.value ? "hebrew" : "latin") : input.labels));
const plan = computed(() =>
  planMap({
    message: input.message,
    rows: input.rows,
    cols: input.cols,
    fill: input.fill,
    reuse: input.reuse,
    labels: labelKind.value,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const usingPicture = computed(() => input.picture && !!image.value);
const problems = computed(() => {
  const list = [...plan.value.problems];
  if (input.picture && !image.value) list.push({ level: "warning", code: "map-no-picture" });
  if (input.picture && imageNotSaved.value) list.push({ level: "warning", code: "map-picture-not-saved" });
  return list;
});
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const rtl = computed(() => (ok.value ? plan.value.rtl : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const textPt = computed(() => frame.value.maxPt);

// The map fills the page below its title: square cells, or the picture's shape.
const LABEL = 7;
const mapTop = computed(() => (input.title.trim() ? titleMm.value + frame.value.mark + 4 : frame.value.mark + 2));
const mapSize = computed(() => {
  const f = frame.value;
  const maxW = f.frameW - 2 * f.mark - LABEL;
  const maxH = f.frameH - mapTop.value - f.mark - LABEL - 2;
  if (usingPicture.value) return fitPicture(imageSize.value, maxW, maxH);
  if (!ok.value) return { w: maxW, h: maxH };
  const cell = Math.min(maxW / plan.value.cols, maxH / plan.value.rows, 25);
  return { w: cell * plan.value.cols, h: cell * plan.value.rows };
});
const mapLeft = computed(() => (frame.value.frameW - mapSize.value.w - LABEL) / 2);
// The answer key shows the map smaller, below the message.
const keyScale = computed(() => {
  const f = frame.value;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - titleMm.value - f.mark - 40;
  return Math.min(1, w / (mapSize.value.w + LABEL), h / (mapSize.value.h + LABEL));
});

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("map.title") }}</h1>
        <p class="sub">{{ t("map.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="mp-msg">{{ t("map.message") }}</label>
        <input id="mp-msg" type="text" dir="auto" v-model="s.message" />
      </div>

      <div class="row">
        <div>
          <label for="mp-rows">{{ t("map.rows") }}</label>
          <input id="mp-rows" type="number" min="2" max="26" step="1" v-model.number="s.rows" />
        </div>
        <div>
          <label for="mp-cols">{{ t("map.cols") }}</label>
          <input id="mp-cols" type="number" min="2" max="26" step="1" v-model.number="s.cols" />
        </div>
      </div>

      <div class="row">
        <div>
          <label for="mp-labels">{{ t("map.labels") }}</label>
          <select id="mp-labels" v-model="s.labels">
            <option value="auto">{{ t("map.labelsAuto") }}</option>
            <option value="latin">A B C</option>
            <option value="hebrew">א ב ג</option>
            <option value="numbers">1 2 3</option>
          </select>
        </div>
        <div>
          <label for="mp-fill">{{ t("map.fill") }}</label>
          <select id="mp-fill" v-model="s.fill">
            <option value="full">{{ t("map.fillFull") }}</option>
            <option value="half">{{ t("map.fillHalf") }}</option>
            <option value="none">{{ t("map.fillNone") }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="mp-title">{{ t("map.sheetTitle") }}</label>
          <input id="mp-title" type="text" dir="auto" v-model="s.title" :placeholder="t('map.sheetTitleHint')" />
        </div>
        <div>
          <label for="mp-paper">{{ t("map.paper") }}</label>
          <select id="mp-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.picture" /> {{ t("map.picture") }}</label>
      </div>
      <div v-if="s.picture">
        <input id="mp-image" type="file" accept="image/*" @change="pickImage" />
        <PhotoNotice />
        <p class="hint">{{ t("map.pictureHint") }}</p>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.reuse" /> {{ t("map.reuse") }}</label>
        <label><input type="checkbox" v-model="s.gridLines" /> {{ t("map.gridLines") }}</label>
        <label><input type="checkbox" v-model="s.writeLines" /> {{ t("map.writeLines") }}</label>
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("map.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("map.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("map.summary", { letters: plan.clues.flat().length, rows: plan.rows, cols: plan.cols }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("map.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('map.pageMap')">
        <div class="place" :style="{ left: mm(mapLeft), top: mm(mapTop) }">
          <MapGrid
            data-fig="map"
            :plan="plan" :width="mapSize.w" :height="mapSize.h" :label="LABEL"
            :image="usingPicture ? image : ''" :grid-lines="input.gridLines"
          />
        </div>
      </PrintSheet>

      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('map.sheet.cluesTitle')" :label="t('map.pageClues')">
        <div class="clues" :style="{ top: mm(titleMm + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt * 1.3}pt` }">
          <template v-for="(word, w) in plan.clues" :key="w">
            <div class="word">
              <div v-for="(l, i) in word" :key="i" class="clue">
                <strong dir="ltr">{{ l.coord }}</strong>
                <span v-if="input.writeLines" class="write" />
              </div>
            </div>
            <span v-if="w < plan.clues.length - 1" class="word-sep">/</span>
          </template>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('map.sheet.keyTitle')" :label="t('map.pageKey')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 3), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p><strong>{{ sheetT("map.sheet.message") }}</strong> {{ input.message.trim() }}</p>
          <p>{{ sheetT("map.sheet.keyHow") }}</p>
          <div class="key-map" :style="{ width: mm((mapSize.w + LABEL) * keyScale), height: mm((mapSize.h + LABEL) * keyScale) }">
            <div :style="{ transform: `scale(${keyScale})`, transformOrigin: '0 0' }">
              <MapGrid
                :plan="plan" :width="mapSize.w" :height="mapSize.h" :label="LABEL"
                :image="usingPicture ? image : ''" :grid-lines="input.gridLines" solution
              />
            </div>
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
.place,
.clues,
.key {
  position: absolute;
}
.clues {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6mm 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.word {
  display: flex;
  flex-wrap: wrap;
  gap: 3mm;
}
.clue {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2mm;
  min-width: 11mm;
}
.write {
  align-self: stretch;
  height: 7mm;
  border-bottom: var(--write-line, 0.4pt solid #888);
}
.word-sep {
  color: #777;
  align-self: flex-start;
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
.key-map {
  margin-top: 2mm;
  overflow: visible;
}
.key-map > div {
  direction: ltr;
}
</style>
