<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import CamGrid from "./CamGrid.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { DEFAULT_MESSAGE, MAX_SIZE, MIN_SIZE, planCamGrille } from "./camgrille.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: DEFAULT_MESSAGE.he },
  en: { message: DEFAULT_MESSAGE.en },
  es: { message: DEFAULT_MESSAGE.es },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.camgrille.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  size: "auto",
  title: "",
  how: "",
  paper: "A4",
  paperMask: false,
  answerKey: true,
  seed: 1,
}));

usePageSize(() => s.paper);

// The poster's language follows the answer (Spanish filler has Ñ).
const sheetLng = computed(() => sheetLang(input.message, lang.value));
const plan = computed(() => planCamGrille({ ...input, lang: sheetLng.value }));
const ok = computed(() => !plan.value.problems.length);
const frame = computed(() => sheetGeometry(input.paper));
const sheetDir = computed(() => (plan.value.rtl ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(plan.value.rtl ? "he" : sheetLng.value === "es" ? "es" : "en", key, params);
const how = computed(() => input.how.trim() || sheetT("cg.sheet.how"));

// The grid as big as the page allows under the title, with a line under it.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const howMm = 16;
  const w = f.frameW - 2 * f.mark;
  const side = Math.min(w, f.frameH - top - f.mark - howMm);
  return { top, howMm, w, side };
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
        <h1>{{ t("cg.title") }}</h1>
        <p class="sub">{{ t("cg.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="cg-msg">{{ t("cg.message") }} <span class="hint">{{ t("cg.messageHint") }}</span></label>
        <input id="cg-msg" type="text" dir="auto" v-model="s.message" />
      </div>
      <div class="row">
        <div>
          <label for="cg-size">{{ t("cg.size") }}</label>
          <select id="cg-size" v-model="s.size">
            <option value="auto">{{ t("cg.auto") }}</option>
            <option v-for="n in MAX_SIZE - MIN_SIZE + 1" :key="n" :value="String(n + MIN_SIZE - 1)">
              {{ n + MIN_SIZE - 1 }}×{{ n + MIN_SIZE - 1 }}
            </option>
          </select>
        </div>
        <div>
          <label for="cg-paper">{{ t("cg.paper") }}</label>
          <select id="cg-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div>
        <label for="cg-title">{{ t("cg.sheetTitle") }} <span class="hint">{{ t("cg.optional") }}</span></label>
        <input id="cg-title" type="text" dir="auto" v-model="s.title" />
      </div>
      <div>
        <label for="cg-how">{{ t("cg.how") }}</label>
        <input id="cg-how" type="text" dir="auto" v-model="s.how" :placeholder="sheetT('cg.sheet.how')" />
      </div>
      <div class="checks">
        <label><input type="checkbox" v-model="s.paperMask" /> {{ t("cg.paperMask") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("cg.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("cg.other") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("cg.summary", { n: plan.letters.length, size: plan.size }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("cg.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('cg.pagePoster')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <CamGrid :plan="plan" :side="layout.side" />
          <p class="how" :style="{ minHeight: mm(layout.howMm) }">{{ how }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.paperMask" :geo="frame" :dir="sheetDir" :title="sheetT('cg.sheet.maskTitle')" :label="t('cg.pageMask')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <CamGrid :plan="plan" :side="layout.side" variant="mask" />
          <p class="how small" :style="{ minHeight: mm(layout.howMm) }">{{ sheetT("cg.sheet.maskHow") }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key" :geo="frame" :dir="sheetDir" :title="sheetT('cg.sheet.keyTitle')" :label="t('cg.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <p class="answer"><strong>{{ sheetT("cg.sheet.answer") }}</strong> <span dir="auto">{{ plan.text }}</span></p>
          <CamGrid :plan="plan" :side="layout.side * 0.8" variant="key" />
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
  font-family: "Heebo", Arial, sans-serif;
}
.how {
  margin: 3mm 0 0;
  text-align: center;
  font-size: 16pt;
  font-weight: 700;
}
.how.small {
  font-size: 11pt;
  font-weight: 400;
}
.answer {
  margin: 0 0 4mm;
  font-size: 14pt;
}
</style>
