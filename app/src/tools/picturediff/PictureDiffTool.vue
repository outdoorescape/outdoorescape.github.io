<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { picturesFor } from "../pictures/pictures.js";
import { LEVELS, MODES, planPictureDiff } from "./picturediff.js";
import { pictureDiffDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.picture-diff.v1", () => pictureDiffDefaults(lang.value));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const choices = computed(() => picturesFor(input.where));
const title = computed(() => input.title.trim() || t(`pd.sheet.title.${input.mode}`));

// Two scenes side by side on a wide page, one above the other on a tall one.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 3;
  const askMm = 9;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - askMm;
  const gap = 6;
  const side = w > h;
  const sceneW = side ? (w - gap) / 2 : w;
  const sceneH = side ? h : (h - gap) / 2;
  return { top, w, h, gap, side, sceneW, sceneH, askMm };
});
const plan = computed(() =>
  planPictureDiff({
    answer: input.answer,
    where: input.where,
    level: input.level,
    mode: input.mode,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    aspect: layout.value.sceneW / layout.value.sceneH,
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const scenes = computed(() => {
  const L = layout.value;
  const cell = Math.min(L.sceneW / plan.value.cols, L.sceneH / plan.value.rows);
  return [plan.value.a, plan.value.b].map((list, k) => ({
    k,
    // Picture 1 comes first in reading order: on the right in Hebrew.
    x: L.side ? (sheetDir.value === "rtl" ? 1 - k : k) * (L.sceneW + L.gap) : 0,
    y: L.side ? 0 : k * (L.sceneH + L.gap),
    items: list.map((it) => ({ ...it, font: cell * 0.68 * it.size })),
  }));
});
// The scene that holds the answer: ringed on the answer page.
const answerScene = computed(() => (plan.value.mode === "extra" ? 1 : 0));
const answerName = computed(() => (plan.value.answer ? plan.value.answer[lang.value] : ""));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("pd.title") }}</h1>
        <p class="sub">{{ t("pd.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="pd-where">{{ t("pd.where") }}</label>
          <select id="pd-where" v-model="s.where">
            <option value="home">{{ t("pd.where.home") }}</option>
            <option value="garden">{{ t("pd.where.out") }}</option>
          </select>
        </div>
        <div>
          <label for="pd-answer">{{ t("pd.answer") }}</label>
          <select id="pd-answer" v-model="s.answer">
            <option v-for="p in choices" :key="p.id" :value="p.id">{{ p.emoji }} {{ p[lang] }}</option>
          </select>
        </div>
      </div>
      <p class="hint">{{ t("pd.answerHint") }}</p>

      <div class="row">
        <div>
          <label for="pd-mode">{{ t("pd.mode") }}</label>
          <select id="pd-mode" v-model="s.mode">
            <option v-for="m in MODES" :key="m" :value="m">{{ t(`pd.mode.${m}`) }}</option>
          </select>
        </div>
        <div>
          <label for="pd-level">{{ t("pd.level") }}</label>
          <select id="pd-level" v-model="s.level">
            <option v-for="l in LEVELS" :key="l" :value="l">{{ t(`pd.level.${l}`) }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="pd-paper">{{ t("pd.paper") }}</label>
          <select id="pd-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("pd.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="pd-title">{{ t("pd.sheetTitle") }}</label>
        <input id="pd-title" type="text" dir="auto" v-model="s.title" :placeholder="t(`pd.sheet.title.${input.mode}`)" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("pd.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("pd.summary", { n: plan.a.length > plan.b.length ? plan.a.length : plan.b.length, answer: answerName }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("pd.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="title" :label="t('pd.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w), height: mm(layout.h + layout.askMm) }">
          <!-- Placed by a wrapper, so the picture itself (data-fig, for the
               phone's card in phone.js) carries no offset of its own. -->
          <div v-for="sc in scenes" :key="sc.k" class="spot" :style="{ left: mm(sc.x), top: mm(sc.y) }">
            <div class="scene" :data-fig="`pic-${sc.k + 1}`" :style="{ width: mm(layout.sceneW), height: mm(layout.sceneH) }">
              <span class="badge">{{ sc.k + 1 }}</span>
              <span
                v-for="it in sc.items"
                :key="it.id"
                class="thing"
                :style="{ left: mm(it.x * layout.sceneW), top: mm(it.y * layout.sceneH), fontSize: mm(it.font), transform: `translate(-50%, -50%) rotate(${it.turn}deg)` }"
                >{{ it.emoji }}</span
              >
            </div>
          </div>
          <p class="ask" :style="{ top: mm(layout.h + 1.5) }">
            <span class="cue" aria-hidden="true">👀 ❓ 🏃</span>
            {{ t(`pd.sheet.ask.${plan.mode}`) }}
          </p>
        </div>
      </PrintSheet>

      <PrintSheet v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="t('pd.sheet.keyTitle')" :label="t('pd.pageKey')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w), height: mm(layout.h + layout.askMm) }">
          <div v-for="sc in scenes" :key="sc.k" class="spot" :style="{ left: mm(sc.x), top: mm(sc.y) }">
            <div class="scene" :style="{ width: mm(layout.sceneW), height: mm(layout.sceneH) }">
              <span class="badge">{{ sc.k + 1 }}</span>
              <span
                v-for="it in sc.items"
                :key="it.id"
                :class="['thing', { ring: sc.k === answerScene && it.id === plan.answer.id }]"
                :style="{ left: mm(it.x * layout.sceneW), top: mm(it.y * layout.sceneH), fontSize: mm(it.font), transform: `translate(-50%, -50%) rotate(${it.turn}deg)` }"
                >{{ it.emoji }}</span
              >
            </div>
          </div>
          <p class="ask key" :style="{ top: mm(layout.h + 1.5) }">
            {{ t("pd.sheet.keyAnswer", { emoji: plan.answer.emoji, name: answerName }) }}
          </p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.body {
  position: absolute;
}
.spot {
  position: absolute;
}
.scene {
  position: relative;
  box-sizing: border-box;
  border: 0.6mm solid #333;
  border-radius: 4mm;
  overflow: hidden;
}
.badge {
  position: absolute;
  top: 2mm;
  inset-inline-start: 2mm;
  width: 8mm;
  height: 8mm;
  border-radius: 50%;
  background: #222;
  color: #fff;
  display: grid;
  place-items: center;
  font: 700 13pt "Heebo", Arial, sans-serif;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.thing {
  position: absolute;
  line-height: 1;
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
}
.thing.ring {
  outline: 0.8mm solid #c0392b;
  outline-offset: 1.5mm;
  border-radius: 50%;
}
.ask {
  position: absolute;
  inset-inline: 0;
  margin: 0;
  text-align: center;
  font: 11pt "Heebo", Arial, sans-serif;
  color: #333;
}
.ask .cue {
  font-size: 14pt;
  margin-inline-end: 3mm;
}
.ask.key {
  font-weight: 700;
  font-size: 13pt;
}
</style>
