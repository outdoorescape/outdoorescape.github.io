<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { alphabetOf } from "../../alphabets.js";
import { convert, GEMATRIA, HE, KEYPAD, lettersOf, METHODS } from "./lockcode.js";
import { lockCodeDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.lockcode.v1", () => lockCodeDefaults(lang.value));

usePageSize(() => s.paper);

const result = computed(() =>
  convert(input.answer, { method: input.method, gematriaBy: input.gematriaBy, digits: input.digits, latin: input.latin }),
);
const ok = computed(() => !result.value.problems.some((p) => p.level === "error"));
const sheetLang = computed(() => (result.value.words.length ? result.value.script : lang.value));
const sheetDir = computed(() => (sheetLang.value === "he" ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(sheetLang.value, key, params);
const frame = computed(() => sheetGeometry(input.paper));

const howKey = computed(() => {
  if (input.method === "gematria") return input.gematriaBy === "word" ? "lc.sheet.gematriaWord" : "lc.sheet.gematriaAll";
  return `lc.sheet.${input.method}`;
});
const how = computed(() => input.instructions.trim() || sheetT(howKey.value));

// Gematria on the answer page: each letter's value and the sum, so the
// organisers can check the players' working, not only the code.
const sums = computed(() => {
  if (input.method !== "gematria" || !result.value.code) return [];
  const parts = result.value.steps.map((st) => ({ letters: lettersOf(st.part).flat().map((c) => [c, GEMATRIA[c] || 0]), total: st.value }));
  return parts.filter((p) => p.letters.length);
});

// What the decoder card shows.
const alphabet = computed(() => [...alphabetOf(sheetLang.value)]);
// English or Spanish alphabet, where the method depends on it.
const latinMatters = computed(
  () => ok.value && result.value.script !== "he" && ["position", "digit", "keypad"].includes(input.method),
);
const table = computed(() => {
  if (input.method === "gematria") return HE.split("").map((c) => [c, GEMATRIA[c]]);
  if (input.method === "position" || input.method === "digit") return alphabet.value.map((c, i) => [c, i + 1]);
  return null;
});
const tableCols = computed(() => {
  const n = table.value?.length || 0;
  return Math.ceil(n / Math.ceil(n / 11));
});
const keys = computed(() => {
  const pad = KEYPAD[sheetLang.value];
  return ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => ({ k, letters: pad[k] || "" }));
});

// Sizes follow the paper: base text size and box size in mm.
const size = computed(() => {
  const f = frame.value;
  const letters = result.value.words.flat().length + result.value.words.length;
  const box = Math.max(4, Math.min(9, (f.frameW - 2 * f.mark) / Math.max(letters, result.value.code.length, 1) - 1));
  return { pt: f.maxPt, box, top: f.titlePt * 0.3528 * 1.9 + f.mark + 2 };
});

const problems = computed(() => result.value.problems);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("lc.title") }}</h1>
        <p class="sub">{{ t("lc.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="lc-answer">{{ t("lc.answer") }}</label>
        <input id="lc-answer" type="text" dir="auto" v-model="s.answer" />
        <p class="hint">{{ t("lc.answerHint") }}</p>
      </div>

      <div>
        <label for="lc-method">{{ t("lc.method") }}</label>
        <select id="lc-method" v-model="s.method">
          <option v-for="m in METHODS" :key="m" :value="m">{{ t(`lc.m.${m}`) }}</option>
        </select>
      </div>

      <div v-if="s.method === 'gematria'">
        <label for="lc-by">{{ t("lc.gematriaBy") }}</label>
        <select id="lc-by" v-model="s.gematriaBy">
          <option value="word">{{ t("lc.byWord") }}</option>
          <option value="all">{{ t("lc.byAll") }}</option>
        </select>
      </div>

      <div v-if="latinMatters">
        <label for="lc-latin">{{ t("lc.latin") }}</label>
        <select id="lc-latin" v-model="s.latin">
          <option value="">{{ t("lc.latinAuto") }}</option>
          <option value="en">{{ t("lc.latinEn") }}</option>
          <option value="es">{{ t("lc.latinEs") }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="lc-digits">{{ t("lc.digits") }}</label>
          <input id="lc-digits" type="number" min="1" max="12" :placeholder="t('lc.digitsHint')" v-model="s.digits" />
        </div>
        <div>
          <label for="lc-paper">{{ t("lc.paper") }}</label>
          <select id="lc-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="lc-how">{{ t("lc.instructions") }}</label>
        <input id="lc-how" type="text" dir="auto" :placeholder="t('lc.instructionsHint')" v-model="s.instructions" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.card" /> {{ t("lc.card") }}</label>
        <label><input type="checkbox" v-model="s.blanks" /> {{ t("lc.blanks") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("lc.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok"><bdi>{{ t("lc.summary", { code: result.code }) }}</bdi></p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("lc.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="sheetT('lc.sheet.title')" :label="t('lc.pageCard')">
        <div class="body" :style="{ top: mm(size.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${size.pt}pt` }">
          <p class="how">{{ how }}</p>

          <template v-if="input.card">
            <div v-if="input.method === 'keypad'" class="keypad" :style="{ width: mm(Math.min(70, frame.frameW * 0.6)) }">
              <div v-for="key in keys" :key="key.k" class="key">
                <span class="digit">{{ key.k }}</span>
                <span class="letters">{{ key.letters }}</span>
              </div>
            </div>
            <div v-else-if="table" class="table" :style="{ gridTemplateColumns: `repeat(${tableCols}, 1fr)` }">
              <div v-for="[c, v] in table" :key="c" class="cell">
                <span class="ch">{{ c }}</span>
                <span class="val">{{ v }}</span>
              </div>
            </div>
          </template>

          <template v-if="input.blanks">
            <div class="label">{{ sheetT("lc.sheet.answer") }}</div>
            <div class="boxes">
              <div v-for="(w, i) in result.words" :key="i" class="word">
                <span v-for="j in w.length" :key="j" class="box" :style="{ width: mm(size.box), height: mm(size.box) }" />
              </div>
            </div>
          </template>

          <div class="label">{{ sheetT("lc.sheet.code") }}</div>
          <div class="boxes" :dir="input.method === 'letters' ? sheetDir : 'ltr'">
            <span v-for="i in result.code.length" :key="i" class="box code" :style="{ width: mm(size.box), height: mm(size.box * 1.2) }" />
          </div>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('lc.sheet.keyTitle')" :label="t('lc.pageKey')"
      >
        <div class="body" :style="{ top: mm(size.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${size.pt}pt` }">
          <p><strong>{{ sheetT("lc.sheet.answer") }}:</strong> {{ input.answer.trim() }}</p>
          <p><strong>{{ sheetT("lc.sheet.method") }}</strong> {{ tIn(sheetLang, howKey) }}</p>
          <div class="steps">
            <div v-for="(st, i) in result.steps" :key="i" class="step">
              <span class="ch">{{ st.part }}</span>
              <span class="val">{{ st.value }}</span>
            </div>
          </div>
          <div v-for="(sum, i) in sums" :key="`g${i}`" class="sum">
            <template v-for="([c, v], j) in sum.letters" :key="j">
              <span v-if="j" class="op">+</span>
              <span class="step"><span class="ch">{{ c }}</span><span class="val">{{ v }}</span></span>
            </template>
            <span class="op">=</span>
            <strong class="total">{{ sum.total }}</strong>
          </div>
          <p class="code-big"><strong>{{ sheetT("lc.sheet.code") }}:</strong> <bdi dir="ltr">{{ result.code }}</bdi></p>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
  text-align: center;
}
.body p {
  margin: 0;
}
.keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.5mm;
  direction: ltr;
}
.key {
  border: 0.4mm solid #222;
  border-radius: 2mm;
  padding: 1mm 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.15;
}
.key .digit {
  font-size: 1.4em;
  font-weight: 700;
}
.key .letters {
  min-height: 1.1em;
  font-size: 0.85em;
  letter-spacing: 0.08em;
}
.table,
.steps {
  display: grid;
  border: 0.3mm solid #222;
  width: 100%;
}
.steps {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  border: none;
  gap: 1.5mm;
}
.cell,
.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 0.2mm solid #888;
  padding: 0.6mm 0;
  line-height: 1.2;
}
.step {
  padding: 0.6mm 1.5mm;
}
.sum {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 1mm;
}
.sum .op,
.sum .total {
  font-family: "Heebo", Arial, sans-serif;
}
.ch {
  font-weight: 700;
}
.val {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 0.85em;
}
.label {
  font-weight: 700;
  margin-top: 1mm;
}
.boxes {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 3mm;
}
.word {
  display: flex;
  gap: 0.8mm;
}
.box {
  display: inline-block;
  border-bottom: 0.4mm solid #222;
}
.box.code {
  border: 0.4mm solid #222;
  border-radius: 1mm;
}
.code-big {
  font-size: 1.4em;
}
</style>
