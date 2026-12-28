<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import WheelDisc from "./WheelDisc.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang as langOf, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { discSizes, planWheel } from "./wheel.js";
import { wheelDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.wheel.v1", () => wheelDefaults(lang.value));

usePageSize(() => s.paper);

const plan = computed(() => planWheel({ ...input, seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
const frame = computed(() => sheetGeometry(input.paper));
const sizes = computed(() => discSizes(frame.value));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const errors = computed(() => plan.value.problems.filter((p) => p.level === "error"));
const statusKind = computed(() => (errors.value.length ? "err" : plan.value.problems.length ? "warn" : "ok"));

// A Latin wheel's labels in English or Spanish, never Hebrew.
const sheetLang = computed(() =>
  plan.value.rtl ? "he" : plan.value.name === "es" ? "es" : langOf(input.message, lang.value === "he" ? "en" : lang.value),
);
const sheetDir = computed(() => (plan.value.rtl ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(sheetLang.value, key, params);

// Both discs share one ring width, so the inner letters line up under the outer.
const ring = computed(() => (sizes.value.outer - sizes.value.inner) / 2);
const titleMm = computed(() => frame.value.titlePt * 0.3528 * 1.9);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("wheel.title") }}</h1>
        <p class="sub">{{ t("wheel.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="wh-msg">{{ t("wheel.message") }}</label>
        <textarea id="wh-msg" v-model="s.message" dir="auto" class="short" />
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="wh-shift">{{ t("wheel.shift") }} <span class="hint">{{ t("wheel.shiftHint") }}</span></label>
          <input id="wh-shift" type="number" min="0" max="25" step="1" v-model.number="s.shift" />
        </div>
        <div>
          <label for="wh-paper">{{ t("wheel.paper") }}</label>
          <select id="wh-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="wh-clue">{{ t("wheel.clue") }}</label>
        <select id="wh-clue" v-model="s.clue">
          <option value="pair">{{ t("wheel.cluePair") }}</option>
          <option value="number">{{ t("wheel.clueNumber") }}</option>
          <option value="none">{{ t("wheel.clueNone") }}</option>
        </select>
      </div>

      <div>
        <label for="wh-cluetext">{{ t("wheel.clueText") }} <span class="hint">{{ t("wheel.clueTextHint") }}</span></label>
        <input id="wh-cluetext" type="text" dir="auto" v-model="s.clueText" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("wheel.answerKey") }}</label>
        <label><input type="checkbox" v-model="s.phone" /> {{ t("wheel.phone") }}</label>
      </div>
      <p v-if="input.phone" class="hint">{{ t("wheel.phoneHint") }}</p>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="!s.shift" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="statusKind">
        <p v-if="ok">{{ t("wheel.summary", { shift: plan.shift, n: plan.alphabet.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("wheel.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :label="t('wheel.pageDiscs')">
        <div class="discs" :style="{ top: mm(frame.mark), bottom: mm(frame.mark), gap: mm(sizes.gap) }">
          <WheelDisc
            :diameter="sizes.outer" :ring="ring" :letters="plan.alphabet" :clockwise="!plan.rtl"
            :label="sheetT('wheel.sheet.outer')"
          />
          <WheelDisc
            :diameter="sizes.inner" :ring="ring" :letters="plan.alphabet" :clockwise="!plan.rtl" shade
            :label="sheetT('wheel.sheet.inner')"
          />
        </div>
      </PrintSheet>

      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('wheel.sheet.cardTitle')" :label="t('wheel.pageCard')">
        <div class="card" :style="{ top: mm(titleMm + frame.mark + 6) }">
          <p class="cipher" :style="{ fontSize: `${frame.titlePt * 1.2}pt` }">{{ plan.cipher }}</p>
          <p v-if="input.clue === 'pair'">{{ sheetT("wheel.sheet.pair", plan.clue) }}</p>
          <p v-else-if="input.clue === 'number'">{{ sheetT("wheel.sheet.number", { shift: plan.shift }) }}</p>
          <p v-if="input.clueText.trim()">{{ input.clueText.trim() }}</p>
          <p v-if="input.clue !== 'none'" class="how">{{ sheetT("wheel.sheet.how") }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('wheel.sheet.keyTitle')" :label="t('wheel.pageKey')"
      >
        <div class="card key" :style="{ top: mm(titleMm + frame.mark + 6) }">
          <p><strong>{{ sheetT("wheel.sheet.keyMessage") }}</strong> {{ input.message.trim() }}</p>
          <p><strong>{{ sheetT("wheel.sheet.keyCipher") }}</strong> {{ plan.cipher }}</p>
          <p>{{ sheetT("wheel.sheet.keyShift", { shift: plan.shift, ...plan.clue }) }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 70px !important;
}
.discs {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.card {
  position: absolute;
  left: 6mm;
  right: 6mm;
  display: flex;
  flex-direction: column;
  gap: 5mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 12pt;
  line-height: 1.5;
}
.cipher {
  font-weight: 700;
  letter-spacing: 0.12em;
  line-height: 1.6;
}
.how {
  color: #444;
  font-size: 10.5pt;
}
.key {
  gap: 3mm;
}
</style>
