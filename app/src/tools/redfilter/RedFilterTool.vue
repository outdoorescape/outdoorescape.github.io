<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import RedNoiseArea from "./RedNoiseArea.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { MESSAGE_COLORS, planRedFilter } from "./redfilter.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: "המפתח מתחת לסלע הפטרייה" },
  en: { message: "The key is under the mushroom rock" },
  es: { message: "La llave está bajo la roca de la seta" },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.redfilter.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  shade: "light",
  density: "medium",
  kinds: "both",
  fontPt: "",
  paper: "A4",
  preview: false,
  testStrip: true,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper);

const plan = computed(() => planRedFilter({ ...input, lang: sheetLang(input.message, lang.value) }));
const ok = computed(() => !plan.value.problems.length);
const frame = computed(() => sheetGeometry(input.paper));
const seed = computed(() => Math.max(1, parseInt(input.seed, 10) || 1));
const area = computed(() => ({
  x: frame.value.mark,
  y: frame.value.mark + 2,
  w: frame.value.frameW - 2 * frame.value.mark,
  h: frame.value.frameH - 2 * frame.value.mark - 4,
}));
const sheetDir = computed(() => (plan.value.rtl ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(plan.value.lang, key, params);
const titleMm = computed(() => frame.value.titlePt * 0.3528 * 1.9);
const shades = ["light", "medium", "dark"];
const sample = computed(() => plan.value.text?.split(/\s+/)[0] || "");
const testRowH = computed(() => Math.min(55, (frame.value.frameH - titleMm.value - 40) / 3 - 10));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("red.title") }}</h1>
        <p class="sub">{{ t("red.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="rf-msg">{{ t("red.message") }}</label>
        <textarea id="rf-msg" v-model="s.message" dir="auto" class="short" />
      </div>

      <div class="row">
        <div>
          <label for="rf-shade">{{ t("red.shade") }}</label>
          <select id="rf-shade" v-model="s.shade">
            <option value="light">{{ t("red.shadeLight") }}</option>
            <option value="medium">{{ t("red.shadeMedium") }}</option>
            <option value="dark">{{ t("red.shadeDark") }}</option>
          </select>
        </div>
        <div>
          <label for="rf-density">{{ t("red.density") }}</label>
          <select id="rf-density" v-model="s.density">
            <option value="low">{{ t("red.low") }}</option>
            <option value="medium">{{ t("red.medium") }}</option>
            <option value="high">{{ t("red.high") }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="rf-kinds">{{ t("red.kinds") }}</label>
          <select id="rf-kinds" v-model="s.kinds">
            <option value="both">{{ t("red.kindsBoth") }}</option>
            <option value="letters">{{ t("red.kindsLetters") }}</option>
            <option value="scribbles">{{ t("red.kindsScribbles") }}</option>
          </select>
        </div>
        <div>
          <label for="rf-paper">{{ t("red.paper") }}</label>
          <select id="rf-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="rf-font">{{ t("red.font") }} <span class="hint">{{ t("red.fontHint") }}</span></label>
        <input id="rf-font" type="number" min="10" max="200" step="2" :placeholder="t('grille.auto')" v-model="s.fontPt" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.preview" /> {{ t("red.preview") }}</label>
        <label><input type="checkbox" v-model="s.testStrip" /> {{ t("red.testStrip") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("red.answerKey") }}</label>
        <label><input type="checkbox" v-model="s.phone" /> {{ t("red.phone") }}</label>
      </div>
      <p v-if="input.phone" class="hint">{{ t("red.phoneHint") }}</p>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'" v-if="!ok">
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("red.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok" :class="{ previewing: input.preview }">
      <PrintSheet :geo="frame" :dir="sheetDir" :label="t('red.pageMessage')">
        <div class="place" :style="{ left: mm(area.x), top: mm(area.y) }">
          <RedNoiseArea
            :width="area.w" :height="area.h" :text="plan.text" :color="plan.color" :rtl="plan.rtl" :lang="plan.lang"
            :density="input.density" :kinds="input.kinds" :seed="seed" :filtered="input.preview"
            :font-pt="parseFloat(input.fontPt) || 0"
          />
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.testStrip"
        :geo="frame" :dir="sheetDir" :title="sheetT('red.sheet.testTitle')" :label="t('red.pageTest')"
      >
        <div class="test" :style="{ top: mm(titleMm + frame.mark + 2), left: mm(area.x), right: mm(area.x) }">
          <p>{{ sheetT("red.sheet.testHow") }}</p>
          <div v-for="shade in shades" :key="shade" class="test-row">
            <strong>{{ sheetT("red.shade" + shade[0].toUpperCase() + shade.slice(1)) }}</strong>
            <RedNoiseArea
              :width="area.w" :height="testRowH" :text="sample" :color="MESSAGE_COLORS[shade]" :rtl="plan.rtl" :lang="plan.lang"
              :density="input.density" :kinds="input.kinds" :seed="seed + 100" :filtered="input.preview"
            />
          </div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('red.sheet.keyTitle')" :label="t('red.pageKey')"
      >
        <div class="test key" :style="{ top: mm(titleMm + frame.mark + 4), left: mm(area.x), right: mm(area.x) }">
          <p><strong>{{ sheetT("red.sheet.message") }}</strong> {{ plan.text }}</p>
          <p>{{ sheetT("red.sheet.how") }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 70px !important;
}
.place,
.test {
  position: absolute;
}
.test {
  display: flex;
  flex-direction: column;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 10.5pt;
  line-height: 1.45;
}
.test-row {
  display: flex;
  flex-direction: column;
  gap: 1mm;
}
.key {
  font-size: 12pt;
}
</style>
