<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import JigsawArt from "./JigsawArt.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { fitPicture, usePicture } from "../../composables/usePicture.js";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { fitMessage } from "../../print/fitText.js";
import { planJigsaw } from "./jigsaw.js";
import PhotoNotice from "../../components/PhotoNotice.vue";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: "הקוד לתיבה הוא 4721" },
  en: { message: "The code for the box is 4721" },
  es: { message: "El código de la caja es 4721" },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.jigsaw.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  source: "text",
  textPos: "center",
  rows: 4,
  cols: 3,
  tabs: true,
  labels: "none",
  cutStyle: "solid",
  textSize: 100,
  textAngle: 0,
  paper: "A4",
  landscape: false,
  answerKey: true,
  seed: 1,
}));

usePageSize(() => s.paper, () => s.landscape);

const { image, size: imageSize, notSaved: imageNotSaved, pick: pickImage } = usePicture(props.settingsKey ? `${props.settingsKey}.image` : "outdoorescape.jigsaw.image");

// source: text | image. A picture may carry the message too: it is printed
// on top whenever one is typed. ("both" is from an earlier version.)
const usingImage = computed(() => input.source !== "text");
const usingText = computed(() => !usingImage.value || !!text.value);
const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const text = computed(() => input.message.trim().replace(/\s+/g, " "));
const rtl = computed(() => (usingText.value && text.value ? /[\u0590-\u05FF]/.test(text.value) : lang.value === "he"));

// The puzzle fills the safe frame inside the corner marks; a picture keeps
// its proportions, so the puzzle takes its shape.
const area = computed(() => {
  const m = frame.value.mark;
  let w = frame.value.frameW - 2 * m;
  let h = frame.value.frameH - 2 * m;
  if (usingImage.value) ({ w, h } = fitPicture(imageSize.value, w, h));
  return { x: (frame.value.frameW - w) / 2, y: (frame.value.frameH - h) / 2, w, h };
});

// Where the message goes: the whole puzzle, or over a picture a band at
// the top or bottom, so the rest of the picture stays clear.
const textBox = computed(() => {
  const h = area.value.h;
  if (!usingImage.value || input.textPos === "center") return { y: 0, h };
  return { y: input.textPos === "top" ? 0 : h * 0.7, h: h * 0.3 };
});
// The largest message that fits its box at the chosen angle, then scaled
// down by the size setting. Lines are wrapped for the box as it is, or for
// the box turned on its side when the message is steep.
const CHAR_W = 0.62;
const LINE_H = 1.25;
const fitted = computed(() => {
  if (!usingText.value || !text.value) return { lines: [], size: 0 };
  const pad = Math.min(area.value.w, textBox.value.h) * 0.06;
  const W = area.value.w - 2 * pad;
  const H = textBox.value.h - 2 * pad;
  const a = ((parseFloat(input.textAngle) || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(a));
  const sin = Math.abs(Math.sin(a));
  let best = { lines: [], size: 0 };
  for (const [w, h] of [[W, H], [H, W]]) {
    const fit = fitMessage(text.value, w, h, { charW: CHAR_W, lineH: LINE_H });
    const bw = Math.max(...fit.lines.map((l) => [...l].length)) * CHAR_W * fit.size;
    const bh = fit.lines.length * LINE_H * fit.size;
    const k = Math.min(1, W / (bw * cos + bh * sin), H / (bw * sin + bh * cos));
    if (fit.size * k > best.size) best = { lines: fit.lines, size: fit.size * k };
  }
  const scale = Math.min(100, Math.max(10, parseFloat(input.textSize) || 100)) / 100;
  return { ...best, size: best.size * scale };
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

const problems = computed(() => {
  const list = [];
  if (usingImage.value && !image.value) list.push({ level: "error", code: "jigsaw-no-image" });
  if (usingText.value && !text.value) list.push({ level: "error", code: "no-message" });
  list.push(...plan.value.problems);
  if (usingImage.value && imageNotSaved.value) list.push({ level: "warning", code: "jigsaw-image-not-saved" });
  return list;
});
const ok = computed(() => !problems.value.some((p) => p.level === "error"));

const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
// The answer key speaks the message's language; for a picture alone, the studio's.
const keyLang = computed(() => (rtl.value ? "he" : usingText.value && text.value ? sheetLang(text.value) : lang.value === "es" ? "es" : "en"));
const sheetT = (key, params) => tIn(keyLang.value, key, params);
const titleMm = computed(() => frame.value.titlePt * 0.3528 * 1.9);
const frontLabels = computed(() => (input.labels === "front" ? "small" : "none"));
// The answer key's picture: as large as fits below the title and notes.
const keyScale = computed(() => {
  const w = frame.value.frameW - 2 * frame.value.mark;
  const h = frame.value.frameH - titleMm.value - frame.value.mark - 55;
  return Math.min(1, w / area.value.w, h / area.value.h);
});

const art = computed(() => ({
  width: area.value.w,
  height: area.value.h,
  plan: plan.value,
  lines: fitted.value.lines,
  textBox: textBox.value,
  halo: usingImage.value,
  angle: parseFloat(input.textAngle) || 0,
  fontMm: fitted.value.size,
  rtl: rtl.value,
  image: usingImage.value ? image.value : "",
}));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("jigsaw.title") }}</h1>
        <p class="sub">{{ t("jigsaw.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="jg-source">{{ t("jigsaw.source") }}</label>
        <select id="jg-source" v-model="s.source">
          <option value="text">{{ t("jigsaw.sourceText") }}</option>
          <option value="image">{{ t("jigsaw.sourceImage") }}</option>
        </select>
      </div>

      <div>
        <label for="jg-msg">{{ t(s.source === "text" ? "jigsaw.message" : "jigsaw.messageOnImage") }}</label>
        <textarea id="jg-msg" v-model="s.message" dir="auto" class="short" />
      </div>
      <div v-if="s.source !== 'text'">
        <label for="jg-image">{{ t("jigsaw.image") }}</label>
        <input id="jg-image" type="file" accept="image/*" @change="pickImage" />
        <PhotoNotice />
        <p class="hint">{{ t("jigsaw.imageHint") }}</p>
      </div>

      <div v-if="s.source !== 'text' && s.message.trim()">
        <label for="jg-pos">{{ t("jigsaw.textPos") }}</label>
        <select id="jg-pos" v-model="s.textPos">
          <option value="center">{{ t("jigsaw.posCenter") }}</option>
          <option value="top">{{ t("jigsaw.posTop") }}</option>
          <option value="bottom">{{ t("jigsaw.posBottom") }}</option>
        </select>
      </div>

      <div class="row">
        <div>
          <label for="jg-rows">{{ t("jigsaw.rows") }}</label>
          <input id="jg-rows" type="number" min="1" max="12" step="1" v-model.number="s.rows" />
        </div>
        <div>
          <label for="jg-cols">{{ t("jigsaw.cols") }}</label>
          <input id="jg-cols" type="number" min="1" max="12" step="1" v-model.number="s.cols" />
        </div>
      </div>

      <div class="row">
        <div>
          <label for="jg-labels">{{ t("jigsaw.labels") }}</label>
          <select id="jg-labels" v-model="s.labels">
            <option value="none">{{ t("jigsaw.labelsNone") }}</option>
            <option value="front">{{ t("jigsaw.labelsFront") }}</option>
            <option value="back">{{ t("jigsaw.labelsBack") }}</option>
          </select>
        </div>
        <div>
          <label for="jg-cut">{{ t("jigsaw.cutStyle") }}</label>
          <select id="jg-cut" v-model="s.cutStyle">
            <option value="solid">{{ t("jigsaw.cutSolid") }}</option>
            <option value="light">{{ t("jigsaw.cutLight") }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="jg-paper">{{ t("jigsaw.paper") }}</label>
          <select id="jg-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="row" v-if="s.source === 'text' || s.message.trim()">
        <div>
          <label for="jg-size">{{ t("jigsaw.textSize") }} <span class="hint">{{ s.textSize }}%</span></label>
          <input id="jg-size" type="range" min="10" max="100" step="5" v-model.number="s.textSize" />
        </div>
        <div>
          <label for="jg-angle">{{ t("jigsaw.textAngle") }} <span class="hint">{{ s.textAngle }}°</span></label>
          <input id="jg-angle" type="range" min="-90" max="90" step="5" v-model.number="s.textAngle" @dblclick="s.textAngle = 0" />
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.tabs" /> {{ t("jigsaw.tabs") }}</label>
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("jigsaw.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("jigsaw.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">
          {{ t("jigsaw.summary", { n: plan.pieces.length, w: plan.pieceW.toFixed(0), h: plan.pieceH.toFixed(0) }) }}
        </p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t(s.labels === "back" ? "jigsaw.printTipBack" : "jigsaw.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :label="t('jigsaw.pagePuzzle')">
        <div class="place" :style="{ left: mm(area.x), top: mm(area.y) }">
          <JigsawArt v-bind="art" :labels="frontLabels" :cut-style="input.cutStyle" />
        </div>
      </PrintSheet>

      <!-- The back of the puzzle sheet: labels where each piece will be, seen from behind -->
      <PrintSheet v-if="input.labels === 'back'" :geo="frame" :dir="sheetDir" :label="t('jigsaw.pageBack')">
        <div class="place" :style="{ left: mm(frame.frameW - area.x - area.w), top: mm(area.y) }">
          <JigsawArt v-bind="art" :lines="[]" image="" labels="big" cut-style="light" mirror />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('jigsaw.sheet.keyTitle')" :label="t('jigsaw.pageKey')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 3), left: mm(frame.mark), right: mm(frame.mark) }">
          <p v-if="usingText"><strong>{{ sheetT("jigsaw.sheet.message") }}</strong> {{ text }}</p>
          <p>{{ sheetT("jigsaw.sheet.pieces", { n: plan.pieces.length, rows: plan.rows, cols: plan.cols }) }}</p>
          <p v-if="input.labels !== 'none'">{{ sheetT("jigsaw.sheet.labels") }}</p>
          <JigsawArt v-bind="art" :labels="input.labels === 'none' ? 'none' : 'big'" cut-style="solid" :scale="keyScale" class="key-art" />
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.place,
.key {
  position: absolute;
}
.key {
  display: flex;
  flex-direction: column;
  gap: 2mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 11pt;
}
.key-art {
  align-self: center;
  margin-top: 2mm;
}
.key-art :deep(.msg),
.key-art :deep(image) {
  opacity: 0.35;
}
.hint {
  margin-top: 4px;
}
</style>
