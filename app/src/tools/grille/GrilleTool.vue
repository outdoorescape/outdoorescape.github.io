<script setup>
import { computed, nextTick, reactive, ref, shallowRef, watch } from "vue";
import PrintSheet from "../../components/PrintSheet.vue";
import FlowText from "./FlowText.vue";
import GrilleLayer from "./GrilleLayer.vue";
import { creditOf, gridLayout, MIN_PT, PAPER, placeWindows, prepare, touchingIds } from "./grille.js";
import { cleanSeed, findPassages } from "./wikiText.js";
import { measureFlow } from "./flowMeasure.js";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { usePageSize } from "../../print/paper.js";
import { defaultsFor } from "./defaults.js";
import { lang, printed, sheetLang as textLang, t } from "../../i18n.js";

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

// Windows that touch another one, ringed in red on page 1 (on screen), so
// it's clear where to reword the text.
const trouble = computed(() => {
  const { solution, layout, spacingUsed } = result.value;
  if (!solution.length || (spacingUsed !== "loose" && spacingUsed !== "none")) return [];
  return [...touchingIds(solution, layout, spacingUsed === "loose")];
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
  flush(); // don't print a stale, still-debouncing state
  setTimeout(() => window.print(), 50);
}

// A cover text from Wikipedia: the passages found for a topic, to pick from.
const topic = ref("");
const wiki = reactive({ busy: false, done: 0, total: 0, passages: null, checked: 0, failed: false });
async function findText() {
  const q = topic.value.trim();
  if (!q || wiki.busy) return;
  Object.assign(wiki, { busy: true, done: 0, total: 0, passages: null, failed: false });
  try {
    // As it will print: with room for the source line under the text.
    const settings = { ...s, source: { title: q }, credit: s.credit !== false };
    const { titles, passages } = await findPassages(q, settings, {
      onProgress: (done, total) => Object.assign(wiki, { done, total }),
      check: s.mode === "flow" ? (cover) => flowCheck(settings, cover) : undefined,
    });
    Object.assign(wiki, { passages, checked: titles.length });
  } catch {
    wiki.failed = true;
  } finally {
    wiki.busy = false;
    probe.value = null;
  }
}
// A found text checked as it will print: flowing, measured in a hidden copy.
const probe = shallowRef(null);
const prober = ref(null);
async function flowCheck(settings, cover) {
  const prep = prepare({ ...settings, cover });
  if (prep.problems.length) return 0;
  probe.value = prep;
  await nextTick();
  if (!prober.value) return 0;
  return cleanSeed(prep, measureFlow(prober.value.$el, prep), settings);
}

function useText(p) {
  const sample = defaultsFor(lang.value).cover;
  if (s.cover.trim() && s.cover !== sample && !window.confirm(t("grille.wikiReplace"))) return;
  s.cover = p.text;
  s.source = { title: p.title, lang: p.lang };
  s.credit = true;
  s.seed = p.seed || 1;
  wiki.passages = null;
}
const credit = computed(() => creditOf(input));

// Labels printed on the sheets follow the cover text's language, not the interface's.
const sheetLang = computed(() => printed[textLang(input.cover, lang.value)] || printed.en);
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
        <p v-if="s.source?.title" class="source">
          <span>{{ t("grille.credit", s.source) }}</span>
          <button type="button" class="link" :aria-label="t('grille.sourceRemove')" @click="s.source = null">×</button>
        </p>
        <label v-if="s.source?.title" class="inline"><input type="checkbox" v-model="s.credit" /> {{ t("grille.creditPrint") }}</label>
      </div>

      <div class="wiki">
        <label for="g-wiki">{{ t("grille.wiki") }} <span class="hint">{{ t("grille.wikiHint") }}</span></label>
        <form class="wiki-row" @submit.prevent="findText">
          <input id="g-wiki" type="search" v-model="topic" dir="auto" :placeholder="t('grille.wikiPlaceholder')" />
          <button type="submit" :disabled="wiki.busy || !topic.trim() || !s.secret.trim()">{{ t("grille.wikiFind") }}</button>
        </form>
        <p v-if="wiki.busy" class="hint" aria-live="polite">{{ t("grille.wikiSearching", wiki) }}</p>
        <p v-else-if="wiki.failed" class="hint">{{ t("grille.wikiFailed") }}</p>
        <p v-else-if="wiki.passages && !wiki.passages.length" class="hint">{{ t("grille.wikiNone", { n: wiki.checked }) }}</p>
        <ul v-else-if="wiki.passages" class="found">
          <li v-for="p in wiki.passages" :key="p.title">
            <div class="found-head">
              <b dir="auto">{{ t("grille.wikiOption", p) }}</b>
              <button type="button" class="small" @click="useText(p)">{{ t("grille.wikiUse") }}</button>
            </div>
            <p class="peek" dir="auto">{{ p.text.slice(0, 140) }}…</p>
          </li>
        </ul>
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
        <PlayHere :settings="s" />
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
            :solution="result.solution" show-text :highlight="input.highlight" :bold="prep.bold" :trouble="trouble"
          />
          <div v-if="credit" class="credit" :style="{ bottom: `${geo.mark + 0.5}mm`, left: `${geo.mark}mm`, right: `${geo.mark}mm` }">
            {{ sheetLang.fromWiki }} {{ credit }}
          </div>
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
      <FlowText
        v-if="probe"
        ref="prober" :paragraphs="probe.paragraphs" :rtl="probe.rtl" :width-mm="probe.geo.gridW" :bold="probe.bold"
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
.credit {
  position: absolute;
  font-size: 7pt;
  color: #555;
}
.source {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 4px 0 0;
  font-size: 13px;
  opacity: 0.85;
}
.source .link {
  border: 0;
  background: none;
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  color: inherit;
  padding: 0 4px;
}
label.inline {
  font-weight: 400;
  font-size: 13px;
}
.wiki-row {
  display: flex;
  gap: 6px;
}
.wiki-row input {
  flex: 1;
  min-width: 0;
}
.found {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.found li {
  border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
  border-radius: 8px;
  padding: 6px 8px;
}
.found-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.peek {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.75;
}

@media print {
  .measure-box {
    display: none;
  }
}
</style>
