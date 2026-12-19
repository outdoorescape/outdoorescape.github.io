<script setup>
import { computed, nextTick, reactive, ref, shallowRef, watch, watchEffect } from "vue";
import PrintSheet from "../../components/PrintSheet.vue";
import FlowText from "./FlowText.vue";
import GrilleLayer from "./GrilleLayer.vue";
import { gridLayout, MIN_PT, PAPER, placeWindows, prepare } from "./grille.js";
import { measureFlow } from "./flowMeasure.js";
import { defaultsFor } from "./defaults.js";
import { lang, printed, t } from "../../i18n.js";

const STORAGE_KEY = "outdoorescape.grille.v1";

function load() {
  try {
    return { ...defaultsFor(lang.value), ...(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}) };
  } catch {
    return { ...defaultsFor(lang.value) };
  }
}

const s = reactive(load());
watch(s, () => localStorage.setItem(STORAGE_KEY, JSON.stringify(s)), { deep: true });

// Debounce the heavy inputs (typing in the text boxes) a little.
const input = reactive({ ...s });
let timer;
watch(
  s,
  () => {
    clearTimeout(timer);
    timer = setTimeout(() => Object.assign(input, s), 250);
  },
  { deep: true },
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
    await document.fonts.load(`${weight} 16px "Frank Ruhl Libre"`, "אבג abc 123");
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

// Keep the printer's paper size in step with the chosen size.
watchEffect(() => {
  const tag = document.getElementById("page-size-style");
  if (tag) tag.textContent = `@page { size: ${s.paper} portrait; margin: 0; }`;
});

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
  Object.assign(input, s); // don't print a stale, still-debouncing state
  setTimeout(() => window.print(), 50);
}

function resetDefaults() {
  Object.assign(s, defaultsFor(lang.value));
}

// Labels printed on the sheets follow the cover text's language, not the interface's.
const sheetLang = computed(() => (prep.value.rtl ? printed.he : printed.en));
const sheetDir = computed(() => (prep.value.rtl ? "rtl" : "ltr"));
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h2>{{ t("tool.grille") }}</h2>
        <p class="sub">{{ t("grille.intro") }}</p>
      </div>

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
        <button @click="resetDefaults">{{ t("grille.reset") }}</button>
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
        <PrintSheet :geo="geo" :title="title" :dir="sheetDir" :label="t('grille.page1', { paper: input.paper })">
          <GrilleLayer
            :geo="geo" :layout="result.layout" :paragraphs="prep.paragraphs" :rtl="result.rtl"
            :solution="result.solution" show-text :highlight="input.highlight" :bold="prep.bold"
          />
        </PrintSheet>
      </div>

      <PrintSheet :geo="geo" :dir="sheetDir" :label="t('grille.page2')">
        <GrilleLayer
          :geo="geo" :layout="result.layout" :rtl="result.rtl" :solution="result.solution"
          show-windows :window-style="input.windowStyle"
        />
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey && result.solution.length"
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
.tool {
  display: grid;
  grid-template-columns: 380px 1fr;
  min-height: calc(100vh - 52px);
}
.panel {
  background: #fffdfb;
  border-inline-end: 1px solid var(--border);
  padding: 18px;
  position: sticky;
  top: 52px;
  height: calc(100vh - 52px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
h2 {
  font-size: 20px;
}
.sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 4px;
  line-height: 1.5;
}
textarea {
  min-height: 200px;
  resize: vertical;
  line-height: 1.45;
}
.row {
  display: flex;
  gap: 10px;
}
.row > div {
  flex: 1;
}
.checks {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}
.checks label {
  font-weight: 400;
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.status {
  font-size: 13px;
  border-radius: 6px;
  padding: 9px 11px;
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.status.ok { background: #e8f5ee; color: var(--ok); }
.status.err { background: #fdecec; color: var(--err); }
.status.warn { background: #fff7e6; color: var(--warn); }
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
.print-tip {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.5;
}
.pages {
  padding: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  overflow-x: auto;
}
.screen-highlight-only {
  display: contents;
}
.measure-box {
  position: absolute;
  top: 0;
  left: -10000px;
  visibility: hidden;
  pointer-events: none;
}
.key-secret {
  position: absolute;
  font-weight: 700;
  border-top: 1pt solid #222;
  padding-top: 1.5mm;
}

@media print {
  .tool {
    display: block;
  }
  .panel {
    display: none;
  }
  .pages {
    display: block;
    padding: 0;
  }
  .measure-box {
    display: none;
  }
}
</style>
