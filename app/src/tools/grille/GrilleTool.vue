<script setup>
import { computed, nextTick, ref, shallowRef, watch } from "vue";
import PrintSheet from "../../components/PrintSheet.vue";
import FlowText from "./FlowText.vue";
import GrilleLayer from "./GrilleLayer.vue";
import { gridLayout, MIN_PT, PAPER, placeWindows, prepare } from "./grille.js";
import { measureFlow } from "./flowMeasure.js";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { usePageSize } from "../../print/paper.js";
import { defaultsFor } from "./defaults.js";
import { lang, printed, t } from "../../i18n.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.grille.v1", () =>
  defaultsFor(lang.value),
);

const prep = computed(() => prepare(input));
const geo = computed(() => prep.value.geo);
const title = computed(() => input.title.trim());

// Flowing text is laid out by the browser: render it in a hidden copy, fit the
// font size and measure where each letter landed.
const measurer = ref(null);
const flowLayout = shallowRef(null);
let measureToken = 0;
watch(
  [prep, () => input.mode],
  async () => {
    const token = ++measureToken;
    if (input.mode !== "flow" || prep.value.problems.length) return;
    const weight = prep.value.bold ? 700 : 400;
    await document.fonts.load(`${weight} 16px "Heebo"`, "אבג abc 123");
    await nextTick(); // the hidden copy now shows the current paragraphs
    if (token !== measureToken || !measurer.value) return;
    flowLayout.value = { prep: prep.value, layout: measureFlow(measurer.value.$el, prep.value) };
  },
  { immediate: true },
);

const layout = computed(() => {
  if (prep.value.problems.length) return null;
  if (input.mode === "grid") return gridLayout(prep.value);
  // Only use a measurement made for the current text and settings.
  return flowLayout.value?.prep === prep.value ? flowLayout.value.layout : null;
});

const result = computed(() => {
  if (prep.value.problems.length) return { problems: prep.value.problems, solution: [], layout: null };
  if (!layout.value) return { problems: [], solution: [], layout: null, pending: true };
  const placed = placeWindows(prep.value, layout.value, {
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    spread: input.spread,
  });
  return { ...placed, layout: layout.value, rtl: prep.value.rtl };
});

usePageSize(() => s.paper);

const errors = computed(() => result.value.problems.filter((p) => p.level === "error"));
const warnings = computed(() => result.value.problems.filter((p) => p.level === "warning"));

function describe(p) {
  return t("problem." + p.code, { ...p, minPt: MIN_PT });
}

const summary = computed(() => {
  const { solution, layout } = result.value;
  if (!solution.length) return "";
  const rows = new Set(solution.map((c) => c.row)).size;
  return t("grille.summary", {
    windows: solution.length,
    rows,
    fontPt: layout.fontPt,
    cols: layout.mode === "grid" ? layout.cols : 0,
    lines: layout.rows,
  });
});

const statusKind = computed(() =>
  result.value.pending ? "" : errors.value.length ? "err" : warnings.value.length ? "warn" : "ok",
);

function reshuffle() {
  s.seed = (parseInt(s.seed, 10) || 1) + 1;
}

function print() {
  flush(); // don't print a stale, still-debouncing state
  setTimeout(() => window.print(), 50);
}

// Labels printed on the sheets follow the cover text's language, not the interface's.
const sheetLang = computed(() => (prep.value.rtl ? printed.he : printed.en));
const sheetDir = computed(() => (prep.value.rtl ? "rtl" : "ltr"));
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("tool.grille") }}</h1>
        <p class="sub">{{ t("grille.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="g-title">{{ t("grille.title") }} <span class="hint">{{ t("grille.optional") }}</span></label>
        <input id="g-title" type="text" v-model="s.title" dir="auto" />
      </div>

      <div>
        <label for="g-cover">{{ t("grille.cover") }} <span class="hint">{{ t("grille.coverHint") }}</span></label>
        <textarea id="g-cover" v-model="s.cover" dir="auto" />
      </div>

      <div>
        <label for="g-secret">{{ t("grille.secret") }} <span class="hint">{{ t("grille.secretHint") }}</span></label>
        <input id="g-secret" type="text" v-model="s.secret" dir="auto" />
      </div>

      <div>
        <label for="g-mode">{{ t("grille.mode") }}</label>
        <select id="g-mode" v-model="s.mode">
          <option value="flow">{{ t("grille.modeFlow") }}</option>
          <option value="grid">{{ t("grille.modeGrid") }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="g-paper">{{ t("grille.paper") }}</label>
          <select id="g-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div>
          <label for="g-font">{{ t("grille.font") }} <span class="hint">{{ t("grille.fontHint") }}</span></label>
          <input id="g-font" type="number" min="5" max="24" step="0.5" :placeholder="t('grille.auto')" v-model="s.fontPt" />
        </div>
      </div>

      <div class="row">
        <div>
          <label for="g-wstyle">{{ t("grille.windows") }}</label>
          <select id="g-wstyle" v-model="s.windowStyle">
            <option value="dashed">{{ t("grille.windowsDashed") }}</option>
            <option value="solid">{{ t("grille.windowsSolid") }}</option>
          </select>
        </div>
        <div>
          <label for="g-seed">{{ t("grille.seed") }}</label>
          <input id="g-seed" type="number" min="1" step="1" v-model="s.seed" />
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.finals" /> {{ t("grille.finals") }}</label>
        <label><input type="checkbox" v-model="s.caseFold" /> {{ t("grille.caseFold") }}</label>
        <label><input type="checkbox" v-model="s.bold" /> {{ t("grille.bold") }}</label>
        <label><input type="checkbox" v-model="s.spread" /> {{ t("grille.spread") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("grille.answerKey") }}</label>
        <label><input type="checkbox" v-model="s.highlight" /> {{ t("grille.highlight") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="errors.length > 0">{{ t("grille.print") }}</button>
        <button @click="reshuffle">{{ t("grille.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="statusKind">
        <p v-if="result.pending">{{ t("grille.computing") }}</p>
        <p v-if="summary">{{ summary }}</p>
        <div v-for="(p, i) in [...errors, ...warnings]" :key="i" class="problem">
          <p>{{ describe(p) }}</p>
          <table v-if="p.code === 'missing-chars'" class="missing">
            <thead>
              <tr><th>{{ t("grille.colChar") }}</th><th>{{ t("grille.colNeed") }}</th><th>{{ t("grille.colHave") }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="m in p.missing" :key="m.ch">
                <td class="ch">{{ m.ch }}</td><td>{{ m.need }}</td><td>{{ m.have }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p class="print-tip">{{ t("grille.printTip") }}</p>
    </aside>

    <main class="pages" v-if="result.layout">
      <div class="screen-highlight-only">
        <PrintSheet marks :geo="geo" :title="title" :dir="sheetDir" :label="t('grille.page1', { paper: input.paper })">
          <GrilleLayer
            :geo="geo" :layout="result.layout" :paragraphs="prep.paragraphs" :rtl="result.rtl"
            :solution="result.solution" show-text :highlight="input.highlight" :bold="prep.bold"
          />
        </PrintSheet>
      </div>

      <PrintSheet marks :geo="geo" :dir="sheetDir" :label="t('grille.page2')">
        <GrilleLayer
          :geo="geo" :layout="result.layout" :rtl="result.rtl" :solution="result.solution"
          show-windows :window-style="input.windowStyle"
        />
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey && result.solution.length" role="key"
        :geo="geo" :dir="sheetDir" :title="(title ? title + ' – ' : '') + sheetLang.answerKey" :label="t('grille.page3')"
      >
        <GrilleLayer
          :geo="geo" :layout="result.layout" :paragraphs="prep.paragraphs" :rtl="result.rtl"
          :solution="result.solution" show-text show-windows highlight :bold="prep.bold"
        />
        <div
          class="key-secret"
          :style="{
            bottom: `${geo.mark + 1}mm`, left: `${geo.mark}mm`, right: `${geo.mark}mm`,
            fontSize: `${Math.max(8, geo.titlePt * 0.7)}pt`,
          }"
        >{{ sheetLang.message }} {{ input.secret.trim() }}</div>
      </PrintSheet>
    </main>

    <!-- Hidden copy of the flowing text, used only for measuring. -->
    <div class="measure-box" aria-hidden="true">
      <FlowText
        v-if="s.mode === 'flow' && prep.paragraphs.length"
        ref="measurer" :paragraphs="prep.paragraphs" :rtl="prep.rtl" :width-mm="geo.gridW" :bold="prep.bold"
      />
    </div>
  </div>
</template>

<style scoped>
.missing {
  margin-top: 6px;
  border-collapse: collapse;
  font-size: 13px;
}
.missing th,
.missing td {
  border: 1px solid currentColor;
  padding: 2px 10px;
  text-align: center;
}
.missing td.ch {
  font-weight: 700;
  font-size: 15px;
}
.screen-highlight-only {
  display: contents;
}
.measure-box {
  position: absolute;
  top: 0;
  /* off the start side: in Hebrew, off the left would widen the page */
  inset-inline-start: -10000px;
  visibility: hidden;
  pointer-events: none;
}
.key-secret {
  position: absolute;
  font-weight: 700;
  border-top: 1pt solid #222;
  padding-top: 1.5mm;
}
#g-cover {
  min-height: 200px;
}

@media print {
  .measure-box {
    display: none;
  }
}
</style>
