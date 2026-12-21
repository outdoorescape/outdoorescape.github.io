<script setup>
import { computed, onMounted, ref, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { goodOutline, pictureById, picturesFor } from "../pictures/pictures.js";
import { drawEmoji } from "../pictures/draw.js";
import { LEVELS, planDots, planDrawingDots } from "./dots.js";
import { drawingOf } from "../pictures/drawings.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, reset, flush } = useToolSettings(props.settingsKey || "outdoorescape.dots.v1", () => ({
  answer: "tree",
  where: "home",
  level: "easy",
  title: "",
  paper: "A4",
  landscape: false,
  answerKey: true,
}));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const choices = computed(() => picturesFor(input.where));
const picture = computed(() => pictureById(input.answer));
const title = computed(() => input.title.trim() || t("dt.sheet.title"));
const answerName = computed(() => (picture.value ? picture.value[lang.value] : ""));

// The picture is drawn on a canvas; its outline gives the dots.
const PX = 360;
const plan = ref({ dots: [], problems: [{ level: "error", code: "dt-drawing" }] });
const art = ref("");
async function draw() {
  const pic = picture.value;
  if (!pic) {
    plan.value = { dots: [], problems: [{ level: "error", code: "dt-no-answer" }] };
    return;
  }
  // A hand-made drawing when there is one: its corners make clear dots.
  const drawing = drawingOf(pic.id);
  if (drawing) {
    art.value = "";
    plan.value = planDrawingDots(drawing, { level: input.level });
    return;
  }
  const canvas = await drawEmoji(pic.emoji, PX);
  const data = canvas.getContext("2d").getImageData(0, 0, PX, PX).data;
  art.value = canvas.toDataURL("image/png");
  const made = planDots(data, PX, PX, { level: input.level });
  if (!goodOutline(pic)) made.problems.push({ level: "warning", code: "dt-weak-shape" });
  plan.value = made;
}
onMounted(draw);
watch([() => input.answer, () => input.level], draw);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

// The drawing fills the page under the title, with what to do below it.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 3;
  const askMm = 14;
  return { top, w: f.frameW - 2 * f.mark, h: f.frameH - top - f.mark - askMm, askMm };
});
// The outline's box with room round it for the numbers, square.
const view = computed(() => {
  const b = plan.value.box;
  if (!b) return { x: 0, y: 0, size: PX };
  const size = Math.max(b.w, b.h) * 1.3;
  return { x: b.x + b.w / 2 - size / 2, y: b.y + b.h / 2 - size / 2, size };
});
const dotR = computed(() => view.value.size * 0.011);
const numberPx = computed(() => view.value.size * (plan.value.dots.length > 20 ? 0.03 : 0.036));
const line = computed(() => plan.value.dots.map((d) => `${d.x},${d.y}`).join(" "));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h2>{{ t("dt.title") }}</h2>
        <p class="sub">{{ t("dt.intro") }}</p>
      </div>

      <div class="row">
        <div>
          <label for="dt-where">{{ t("dt.where") }}</label>
          <select id="dt-where" v-model="s.where">
            <option value="home">{{ t("dt.where.home") }}</option>
            <option value="garden">{{ t("dt.where.out") }}</option>
          </select>
        </div>
        <div>
          <label for="dt-answer">{{ t("dt.answer") }}</label>
          <select id="dt-answer" v-model="s.answer">
            <option v-for="p in choices" :key="p.id" :value="p.id">{{ p.emoji }} {{ p[lang] }}{{ goodOutline(p) ? "" : " ⚠" }}</option>
          </select>
        </div>
      </div>
      <p class="hint">{{ t("dt.answerHint") }}</p>

      <div>
        <label for="dt-level">{{ t("dt.level") }}</label>
        <select id="dt-level" v-model="s.level">
          <option v-for="(n, l) in LEVELS" :key="l" :value="l">{{ t(`dt.level.${l}`, { n }) }}</option>
        </select>
      </div>

      <div class="row">
        <div>
          <label for="dt-paper">{{ t("dt.paper") }}</label>
          <select id="dt-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("dt.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="dt-title">{{ t("dt.sheetTitle") }}</label>
        <input id="dt-title" type="text" dir="auto" v-model="s.title" :placeholder="t('dt.sheet.title')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("dt.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="reset">{{ t("common.reset") }}</button>
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("dt.summary", { n: plan.dots.length, answer: answerName }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("dt.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="title" :label="t('dt.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <svg :viewBox="`${view.x} ${view.y} ${view.size} ${view.size}`" :style="{ width: mm(Math.min(layout.w, layout.h)), height: mm(Math.min(layout.w, layout.h)) }">
            <!-- A drawing's details print as they are: they help tell what it is. -->
            <path v-for="(dd, k) in plan.details || []" :key="`k${k}`" :d="dd" class="detail" :stroke-width="dotR * 0.6" />
            <g v-for="d in plan.dots" :key="d.n">
              <circle :cx="d.x" :cy="d.y" :r="d.n === 1 ? dotR * 1.5 : dotR" :class="{ first: d.n === 1 }" :stroke-width="dotR * 0.45" />
              <text :x="d.lx" :y="d.ly" :font-size="d.n === 1 ? numberPx * 1.25 : numberPx" text-anchor="middle" dominant-baseline="central" :class="{ first: d.n === 1 }">{{ d.n }}</text>
            </g>
          </svg>
          <p class="ask" :style="{ height: mm(layout.askMm) }">
            <span class="pencil" aria-hidden="true">✏️</span>
            <b dir="ltr">1 → 2 → 3 … {{ plan.dots.length }} → 1</b>
            <span>{{ t("dt.sheet.ask") }}</span>
          </p>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('dt.sheet.keyTitle')" :label="t('dt.pageKey')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <svg :viewBox="`${view.x} ${view.y} ${view.size} ${view.size}`" :style="{ width: mm(Math.min(layout.w, layout.h) * 0.8), height: mm(Math.min(layout.w, layout.h) * 0.8) }">
            <image v-if="art" :href="art" x="0" y="0" :width="PX" :height="PX" opacity="0.35" />
            <polygon v-if="plan.outline" :points="plan.outline.map((p) => p.join(',')).join(' ')" class="filled" />
            <path v-for="(d, k) in plan.details || []" :key="`k${k}`" :d="d" class="detail" :stroke-width="dotR * 0.7" />
            <polygon :points="line" class="joined" :stroke-width="dotR * 0.8" />
            <circle v-for="d in plan.dots" :key="d.n" :cx="d.x" :cy="d.y" :r="dotR" />
          </svg>
          <p class="key-answer">{{ t("dt.sheet.keyAnswer", { emoji: picture.emoji, name: answerName }) }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
}
svg {
  display: block;
}
circle {
  fill: #111;
}
circle.first {
  fill: #fff;
  stroke: #111;
}
.detail {
  fill: none;
  stroke: #333;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.filled {
  fill: #f1ece2;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
text {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  fill: #333;
}
text.first {
  fill: #000;
}
.joined {
  fill: none;
  stroke: #c0392b;
  stroke-linejoin: round;
}
.ask {
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3mm;
  font: 12pt "Heebo", Arial, sans-serif;
  color: #333;
}
.ask b {
  font: 700 13pt "Heebo", Arial, sans-serif;
}
.pencil {
  font-size: 18pt;
}
.key-answer {
  margin: 4mm 0 0;
  font: 700 13pt "Heebo", Arial, sans-serif;
}
</style>
