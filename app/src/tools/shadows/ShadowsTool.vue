<script setup>
import { computed, onMounted, ref, watch } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { picturesFor } from "../pictures/pictures.js";
import { shadowOf } from "../pictures/draw.js";
import { LEVELS, planShadows } from "./shadows.js";
import { shadowsDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.shadows.v1", () => shadowsDefaults(lang.value));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const choices = computed(() => picturesFor(input.where));
const title = computed(() => input.title.trim() || t("sh.sheet.title"));
const plan = computed(() => planShadows({ answer: input.answer, where: input.where, level: input.level, seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
const answerName = computed(() => (plan.value.answer ? plan.value.answer[lang.value] : ""));

// The shadow is the picture drawn all black on a canvas.
const shadow = ref("");
async function draw() {
  shadow.value = plan.value.answer ? await shadowOf(plan.value.answer.emoji, 400, { mirror: plan.value.mirror }) : "";
}
onMounted(draw);
watch(() => [plan.value.answer?.id, plan.value.mirror], draw);
const problems = computed(() => (plan.value.problems.length ? plan.value.problems : shadow.value ? [] : [{ level: "error", code: "sh-drawing" }]));
const ok = computed(() => !problems.value.some((p) => p.level === "error"));

// The shadow on top, the pictures to choose from below it.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 3;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark;
  const n = plan.value.choices.length;
  const wide = w > h;
  const cols = wide ? n : n === 4 ? 2 : Math.min(3, n);
  const rows = Math.ceil(n / cols);
  const shadowMm = Math.min(w * (wide ? 0.4 : 0.6), h * (wide ? 0.5 : 0.38));
  const askMm = 12;
  const gridH = h - shadowMm - askMm - 4;
  const cell = Math.min(w / cols, gridH / rows);
  return { top, w, h, cols, rows, shadowMm, askMm, cell };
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
        <h1>{{ t("sh.title") }}</h1>
        <p class="sub">{{ t("sh.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="sh-where">{{ t("sh.where") }}</label>
          <select id="sh-where" v-model="s.where">
            <option value="home">{{ t("sh.where.home") }}</option>
            <option value="garden">{{ t("sh.where.out") }}</option>
          </select>
        </div>
        <div>
          <label for="sh-answer">{{ t("sh.answer") }}</label>
          <select id="sh-answer" v-model="s.answer">
            <option v-for="p in choices" :key="p.id" :value="p.id">{{ p.emoji }} {{ p[lang] }}</option>
          </select>
        </div>
      </div>
      <p class="hint">{{ t("sh.answerHint") }}</p>

      <div>
        <label for="sh-level">{{ t("sh.level") }}</label>
        <select id="sh-level" v-model="s.level">
          <option v-for="(v, l) in LEVELS" :key="l" :value="l">{{ t(`sh.level.${l}`, { n: v.count }) }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="sh-paper">{{ t("sh.paper") }}</label>
          <select id="sh-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("sh.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="sh-title">{{ t("sh.sheetTitle") }}</label>
        <input id="sh-title" type="text" dir="auto" v-model="s.title" :placeholder="t('sh.sheet.title')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("sh.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("sh.summary", { n: plan.choices.length, answer: answerName }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("sh.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet v-for="role in input.answerKey ? ['puzzle', 'key'] : ['puzzle']" :key="role" :role="role" :geo="frame" :dir="sheetDir"
        :title="role === 'key' ? t('sh.sheet.keyTitle') : title" :label="role === 'key' ? t('sh.pageKey') : t('sh.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w), height: mm(layout.h) }">
          <!-- The shadow and the choices, for the phone's card (phone.js); not on the answer page. -->
          <img :src="shadow" class="shadow" alt="" :data-fig="role === 'puzzle' ? 'shadow' : undefined" :style="{ width: mm(layout.shadowMm), height: mm(layout.shadowMm) }" />
          <p class="ask" :style="{ height: mm(layout.askMm) }">
            <span aria-hidden="true">👆 ❓ 👇 ⭕</span>
            <span>{{ t("sh.sheet.ask") }}</span>
          </p>
          <div class="choices" :data-fig="role === 'puzzle' ? 'choices' : undefined" :style="{ gridTemplateColumns: `repeat(${layout.cols}, ${mm(layout.cell)})`, gridAutoRows: mm(layout.cell) }">
            <span v-for="p in plan.choices" :key="p.id" class="choice" :class="{ right: role === 'key' && p.id === plan.answer.id }">
              <span class="pic" :style="{ fontSize: mm(layout.cell * 0.5) }">{{ p.emoji }}</span>
            </span>
          </div>
          <p v-if="role === 'key'" class="key-answer">{{ t("sh.sheet.keyAnswer", { emoji: plan.answer.emoji, name: answerName }) }}</p>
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
.shadow {
  display: block;
  object-fit: contain;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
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
.ask span:first-child {
  font-size: 16pt;
}
.choices {
  display: grid;
  justify-content: center;
}
.choice {
  display: grid;
  place-items: center;
  border: 0.4mm dashed #bbb;
  border-radius: 4mm;
  margin: 1.5mm;
}
.choice.right {
  border: 1.2mm solid #c0392b;
  border-radius: 50%;
}
.pic {
  line-height: 1;
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
}
.key-answer {
  margin: 2mm 0 0;
  font: 700 13pt "Heebo", Arial, sans-serif;
}
</style>
