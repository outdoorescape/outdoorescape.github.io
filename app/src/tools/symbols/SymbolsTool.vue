<script setup>
import { computed } from "vue";
import "./messages.js";
import "../wheel/messages.js"; // shares the "off-wheel" warning text
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import SymbolGlyph from "./SymbolGlyph.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { fitSizes, planSymbols } from "./symbols.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { message: "המפתח מתחת לסלע הפטרייה", title: "" },
  en: { message: "The key is under the mushroom rock", title: "" },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.symbols.v1", () => ({
  ...DEFAULTS[lang.value],
  set: "pigpen",
  shuffle: false,
  size: 12,
  paper: "A4",
  landscape: false,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper, () => !!s.landscape);

const plan = computed(() => planSymbols({ ...input, seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const statusKind = computed(() => (!ok.value ? "err" : plan.value.problems.length ? "warn" : "ok"));

const sheetDir = computed(() => (plan.value.rtl ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(plan.value.rtl ? "he" : "en", key, params);
const titleMm = computed(() => frame.value.titlePt * 0.3528 * 1.9);
// The sizes asked for, shrunk where the page is too small for them (A6).
const msgTop = computed(() => (input.title.trim() ? titleMm.value + frame.value.mark + 4 : frame.value.mark + 4));
const keyTop = computed(() => titleMm.value + frame.value.mark + 4);
const fitted = computed(() => {
  const f = frame.value;
  const room = (top) => f.frameH - top - 9; // the logo line at the foot
  return ok.value
    ? fitSizes(plan.value.words, plan.value.key.length, { size: Math.max(4, +input.size || 12), width: f.frameW - 12, height: room(msgTop.value), keyHeight: room(keyTop.value) })
    : { size: 12, keySize: 9 };
});
const size = computed(() => fitted.value.size);
const keySize = computed(() => fitted.value.keySize);
const shrunk = computed(() => ok.value && size.value < Math.max(4, +input.size || 12));

const count = computed(() => (ok.value ? plan.value.words.flat().filter((tk) => tk.symbol).length : 0));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("symbols.title") }}</h1>
        <p class="sub">{{ t("symbols.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="sy-msg">{{ t("symbols.message") }}</label>
        <textarea id="sy-msg" v-model="s.message" dir="auto" class="short" />
      </div>

      <div>
        <label for="sy-title">{{ t("symbols.title2") }} <span class="hint">{{ t("grille.optional") }}</span></label>
        <input id="sy-title" type="text" dir="auto" v-model="s.title" />
      </div>

      <div>
        <label for="sy-set">{{ t("symbols.set") }}</label>
        <select id="sy-set" v-model="s.set">
          <option value="pigpen">{{ t("symbols.setPigpen") }}</option>
          <option value="shapes">{{ t("symbols.setShapes") }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="sy-size">{{ t("symbols.size") }}</label>
          <input id="sy-size" type="number" min="4" max="40" step="1" v-model.number="s.size" />
        </div>
        <div>
          <label for="sy-paper">{{ t("symbols.paper") }}</label>
          <select id="sy-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">

        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label><input type="checkbox" v-model="s.shuffle" /> {{ t("symbols.shuffle") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("symbols.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="s.shuffle" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="statusKind">
        <p v-if="ok">{{ t("symbols.summary", { symbols: count, words: plan.words.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
        <p v-if="shrunk">{{ t("symbols.shrunk", { size: size }) }}</p>
      </div>

      <p class="print-tip">{{ t("symbols.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('symbols.pageMessage')">
        <div class="area" :style="{ top: mm(msgTop) }">
          <div class="words" data-fig="message" :style="{ gap: `${size * 0.35}mm ${size * 0.9}mm` }">
            <template v-for="(word, wi) in plan.words" :key="wi">
              <!-- An Enter in the message: a new row, with a little more space -->
              <span v-if="word.br" class="row-break" />
              <span class="word">
                <template v-for="(tk, i) in word" :key="i">
                  <SymbolGlyph v-if="tk.symbol" :symbol="tk.symbol" :size="size" />
                  <span v-else class="plain" :style="{ fontSize: `${size * 0.7}mm` }">{{ tk.char }}</span>
                </template>
              </span>
            </template>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('symbols.sheet.keyTitle')" :label="t('symbols.pageKey')">
        <div class="area" :style="{ top: mm(keyTop) }">
          <div class="key" data-fig="legend" :style="{ gridTemplateColumns: `repeat(auto-fill, minmax(${keySize * 2.4}mm, 1fr))` }">
            <div v-for="k in plan.key" :key="k.letter" class="key-cell">
              <SymbolGlyph :symbol="k.symbol" :size="keySize" />
              <span :style="{ fontSize: `${keySize * 0.75}mm` }">{{ k.letter }}</span>
            </div>
          </div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('symbols.sheet.answerTitle')" :label="t('symbols.pageAnswer')"
      >
        <div class="area answer" :style="{ top: mm(titleMm + frame.mark + 4) }">
          <p class="rows"><strong>{{ sheetT("symbols.sheet.message") }}</strong> {{ input.message.trim() }}</p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 70px !important;
}
.area {
  position: absolute;
  left: 6mm;
  right: 6mm;
}
.words {
  display: flex;
  flex-wrap: wrap;
}
.rows {
  white-space: pre-line;
}
.row-break {
  flex-basis: 100%;
  height: 0;
}
.word {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}
.plain {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  padding: 0 0.6mm;
}
.key {
  display: grid;
  gap: 3mm;
}
.key-cell {
  display: flex;
  align-items: center;
  gap: 2mm;
  border: 0.4pt solid #bbb;
  border-radius: 1.5mm;
  padding: 1.5mm 2mm;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
}
.answer {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 12pt;
}
</style>
