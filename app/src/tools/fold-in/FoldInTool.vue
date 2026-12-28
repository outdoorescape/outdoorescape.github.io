<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import FoldBlock from "./FoldBlock.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planFoldIn } from "./foldin.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: {
    secret: "המפתח מחכה מתחת לספסל הירוק ליד הבאר",
    cover:
      "בבוקר יצאנו לדרך מוקדם, עוד לפני שהשמש עלתה מעל ההרים. הדרך עברה בין שדות ופרדסים, ואחר כך טיפסה בשביל צר אל ראש הגבעה. משם ראינו את כל העמק, את הכפר הקטן ואת הנחל שזורם לאורכו. עצרנו לנוח בצל של עץ אלון גדול, אכלנו ארוחת בוקר ושתינו הרבה מים. אחר כך המשכנו ללכת לאורך הנחל עד שהגענו למעיין, ושם טבלנו את הרגליים במים הקרים וסיפרנו סיפורים עד הצהריים.",
  },
  en: {
    secret: "The key waits under the green bench by the well",
    cover:
      "In the morning we set out early, before the sun had climbed above the hills. The road ran between fields and orchards, then climbed a narrow path to the top of the hill. From there we could see the whole valley, the little village and the stream that runs along it. We stopped to rest in the shade of a great oak, ate breakfast and drank plenty of water. Then we walked on along the stream until we reached the spring, where we dipped our feet in the cold water and told stories until noon.",
  },
  es: {
    secret: "La llave espera bajo el banco verde junto al pozo",
    cover:
      "Por la mañana salimos temprano, antes de que el sol asomara por encima de los montes. El camino pasaba entre campos y huertos, y luego subía por una senda estrecha hasta lo alto de la colina. Desde allí se veía todo el valle, el pueblecito y el arroyo que lo recorre. Paramos a descansar a la sombra de una gran encina, desayunamos y bebimos mucha agua. Después seguimos andando junto al arroyo hasta llegar al manantial, donde metimos los pies en el agua fría y estuvimos contando historias hasta mediodía.",
  },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.fold-in.v1", () => ({
  ...(DEFAULTS[lang.value] || DEFAULTS.en),
  title: "",
  mode: "text",
  size: "large",
  strip: "",
  extra: 8,
  paper: "A4",
  instructions: true,
  answerKey: true,
  seed: 1,
}));

usePageSize(() => s.paper);

const frame = computed(() => sheetGeometry(input.paper));
const SIZES = { small: 1, medium: 1.3, large: 1.7 };
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const hasTitle = computed(() => !!input.title.trim());

// The grid: cell size from the letter size, as many columns as fit the frame.
const grid = computed(() => {
  const f = frame.value;
  const W = f.frameW - 2 * f.mark;
  const pt = f.maxPt * (SIZES[input.size] || 1.3);
  const fontMm = pt * PT_TO_MM;
  const letters = input.mode === "letters";
  // Text mode is typewritten (monospace), so fixed cells look like ordinary text.
  const cw = fontMm * (letters ? 0.92 : 0.6);
  const lh = fontMm * (letters ? 1.45 : 1.55);
  const cols = Math.floor(W / cw);
  const pad = Math.max(6, f.mark + 2.5);
  const top = (hasTitle.value ? titleMm.value + 2 : 0) + f.mark + 2;
  const textPt = f.maxPt;
  const notesH = input.instructions ? textPt * PT_TO_MM * 1.45 * 2 + 4 : 0;
  const availH = f.frameH - top - f.mark - 2 * pad - notesH;
  const font = letters ? "'Heebo', Arial, sans-serif" : "'Courier New', 'Liberation Mono', 'DejaVu Sans Mono', monospace";
  return { W, pt, fontMm, cw, lh, cols, pad, top, textPt, font, maxRows: Math.max(1, Math.floor(availH / lh)) };
});

const plan = computed(() =>
  planFoldIn({
    secret: input.secret,
    cover: input.cover,
    cols: grid.value.cols,
    strip: parseInt(input.strip, 10) || 0,
    maxRows: grid.value.maxRows,
    mode: input.mode,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    extraLines: parseInt(input.extra, 10) || 0,
    lang: lang.value,
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const warnings = computed(() => plan.value.problems.filter((p) => p.level !== "info"));
const rtl = computed(() => (plan.value.rtl ?? lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : plan.value.script || (lang.value === "es" ? "es" : "en"), key, params);

// Printed rows, left to right.
const printed = computed(() => plan.value.rows.map((row) => (rtl.value ? [...row].reverse() : row)));
const sheetRows = computed(() => printed.value.map((row) => row.map((c) => ({ ch: c.ch }))));
// A and B: A is on the side read first (right in Hebrew).
const folds = computed(() => {
  const p = plan.value;
  const left = { at: p.strip, dir: 1 };
  const right = { at: p.cols - p.strip, dir: -1 };
  const [a, b] = rtl.value ? [right, left] : [left, right];
  return [
    { ...a, label: sheetT("fold.sheet.a") },
    { ...b, label: sheetT("fold.sheet.b") },
  ];
});

// Answer key: the folded page (strips joined) and the open page, shaded.
const foldedRows = computed(() => {
  const st = plan.value.strip;
  return printed.value.map((row) =>
    [...row.slice(0, st), ...row.slice(row.length - st)].map((c) => ({ ch: c.ch, strong: !!c.secret })),
  );
});
const openRows = computed(() => printed.value.map((row) => row.map((c) => ({ ch: c.ch, shade: !!c.secret }))));
const keyScale = computed(() => {
  const g = grid.value;
  const f = frame.value;
  const rows = plan.value.rows.length || 1;
  const textH = g.textPt * PT_TO_MM * 1.5 * (3 + Math.ceil(([...input.secret].length * 0.5 * g.textPt * PT_TO_MM) / g.W));
  const avail = f.frameH - (titleMm.value + f.mark + 4) - f.mark - textH - 12;
  // The folded block at scale k, the open one at k × 0.6.
  const k = Math.min(1, avail / (rows * g.lh * 1.6), g.W / (2 * plan.value.strip * g.cw + 4));
  return Math.max(0.2, k);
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
        <h1>{{ t("fold.title") }}</h1>
        <p class="sub">{{ t("fold.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="fold-secret">{{ t("fold.secret") }}</label>
        <textarea id="fold-secret" v-model="s.secret" dir="auto" class="short" />
      </div>

      <div>
        <label for="fold-cover">{{ t("fold.cover") }} <span class="hint">{{ t("fold.coverHint") }}</span></label>
        <textarea id="fold-cover" v-model="s.cover" dir="auto" />
      </div>

      <div class="row">
        <div>
          <label for="fold-mode">{{ t("fold.mode") }}</label>
          <select id="fold-mode" v-model="s.mode">
            <option value="text">{{ t("fold.modeText") }}</option>
            <option value="letters">{{ t("fold.modeLetters") }}</option>
          </select>
        </div>
        <div>
          <label for="fold-size">{{ t("fold.size") }}</label>
          <select id="fold-size" v-model="s.size">
            <option value="small">{{ t("fold.small") }}</option>
            <option value="medium">{{ t("fold.medium") }}</option>
            <option value="large">{{ t("fold.large") }}</option>
          </select>
        </div>
      </div>

      <div class="row">
        <div>
          <label for="fold-strip">{{ t("fold.strip") }}</label>
          <input id="fold-strip" type="number" min="1" step="1" :placeholder="t('grille.auto')" v-model="s.strip" />
        </div>
        <div>
          <label for="fold-extra">{{ t("fold.extra") }}</label>
          <input id="fold-extra" type="number" min="0" max="30" step="1" v-model.number="s.extra" />
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="fold-title">{{ t("fold.sheetTitle") }}</label>
          <input id="fold-title" type="text" dir="auto" v-model="s.title" :placeholder="t('fold.optional')" />
        </div>
        <div>
          <label for="fold-paper">{{ t("fold.paper") }}</label>
          <select id="fold-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.instructions" /> {{ t("fold.instructions") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("fold.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("fold.summary", { rows: plan.rows.length, cols: plan.cols, strip: plan.strip }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("fold.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.title.trim()" :label="t('fold.pageSheet')">
        <div class="body" :style="{ top: mm(grid.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${grid.textPt}pt` }">
          <FoldBlock
            :rows="sheetRows" :cw="grid.cw" :lh="grid.lh" :font-mm="grid.fontMm" :width="grid.W"
            :pad="grid.pad" :folds="folds" :weight="input.mode === 'letters' ? 600 : 500" :font="grid.font"
          />
          <p v-if="input.instructions" class="notes">{{ sheetT("fold.sheet.how") }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('fold.sheet.keyTitle')" :label="t('fold.pageKey')"
      >
        <div class="body key" :style="{ top: mm(titleMm + frame.mark + 4), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${grid.textPt}pt` }">
          <p><strong>{{ sheetT("fold.sheet.secret") }}</strong> {{ input.secret.trim() }}</p>
          <p><strong>{{ sheetT("fold.sheet.folded") }}</strong></p>
          <FoldBlock
            :rows="foldedRows" :cw="grid.cw" :lh="grid.lh" :font-mm="grid.fontMm" :width="grid.W"
            :scale="keyScale" :seam="plan.strip" :weight="input.mode === 'letters' ? 600 : 500" :font="grid.font"
          />
          <p><strong>{{ sheetT("fold.sheet.unfolded") }}</strong></p>
          <FoldBlock
            :rows="openRows" :cw="grid.cw" :lh="grid.lh" :font-mm="grid.fontMm" :width="grid.W"
            :scale="keyScale * 0.6" :weight="input.mode === 'letters' ? 600 : 500" :font="grid.font"
          />
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.panel textarea.short {
  min-height: 70px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
}
.notes {
  margin: 0;
  text-align: center;
}
.key {
  align-items: stretch;
}
.key p {
  margin: 0;
}
</style>
