<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import PhoneOption from "../../components/PhoneOption.vue";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { checkAcrostic, runs, skeleton } from "./acrostic.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: {
    message: "מעיין",
    heading: "מכתב מהשומר",
    text: "מי שמגיע עד לכאן כבר עבר דרך ארוכה.\nעוד מעט תגלו למה כדאי היה.\nיש כאן סוד ששמור כבר שנים,\nילדים ומבוגרים חיפשו אותו.\nנסו לקרוא שוב, הפעם מההתחלה.",
  },
  en: {
    message: "SPRING",
    heading: "A letter from the ranger",
    text: "Someone who reached this far has walked a long way.\nPlease rest a moment in the shade.\nRemember what you saw on the trail,\nIt may matter more than you think.\nNot every secret hides in the sand;\nGo back to the start and read again.",
  },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.acrostic.v1", () => ({
  ...DEFAULTS[lang.value],
  mode: "lines",
  n: 3,
  hint: "gentle",
  paper: "A5",
  answerKey: true,
  phone: false,
}));

usePageSize(() => s.paper);

const check = computed(() => checkAcrostic({ message: input.message, text: input.text, mode: input.mode, n: input.n }));
const ok = computed(() => check.value.ok);
const rtl = computed(() => /[\u0590-\u05FF]/.test(input.text || input.message) || (!input.text && lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);

const frame = computed(() => sheetGeometry(input.paper));
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);

// Text size: as large as fits the page, never larger than the paper's usual size.
const layout = computed(() => {
  const f = frame.value;
  const top = titleMm.value + f.mark + 4;
  const w = f.frameW - 2 * f.mark;
  const hintLines = input.hint === "none" ? 0 : 2;
  const lines = String(input.text || "").split("\n");
  const longest = Math.max(10, ...lines.map((l) => [...l].length));
  const rowsGuess = lines.length + hintLines + (input.heading ? 2 : 0);
  const h = f.frameH - top - f.mark - 4;
  const byHeight = h / (rowsGuess * 1.7 * PT_TO_MM);
  const byWidth = w / (longest * 0.5 * PT_TO_MM);
  const pt = Math.max(7, Math.min(f.maxPt * 1.3, byHeight, byWidth));
  return { top, w, pt };
});

const pieces = computed(() => runs(input.text, check.value.units));

function startFromSkeleton() {
  s.text = skeleton(input.message, input.mode === "nth" ? "lines" : input.mode);
}

const hintText = computed(() => {
  if (input.hint === "none") return "";
  return sheetT(`ac.sheet.hint.${input.hint}.${input.mode}`, { n: input.n });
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
        <h1>{{ t("ac.title") }}</h1>
        <p class="sub">{{ t("ac.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="ac-msg">{{ t("ac.message") }}</label>
        <input id="ac-msg" type="text" dir="auto" v-model="s.message" />
      </div>

      <div class="row">
        <div>
          <label for="ac-mode">{{ t("ac.mode") }}</label>
          <select id="ac-mode" v-model="s.mode">
            <option value="lines">{{ t("ac.modeLines") }}</option>
            <option value="words">{{ t("ac.modeWords") }}</option>
            <option value="nth">{{ t("ac.modeNth") }}</option>
          </select>
        </div>
        <div v-if="s.mode === 'nth'">
          <label for="ac-n">{{ t("ac.n") }}</label>
          <input id="ac-n" type="number" min="2" max="20" step="1" v-model="s.n" />
        </div>
      </div>

      <div>
        <label for="ac-heading">{{ t("ac.heading") }}</label>
        <input id="ac-heading" type="text" dir="auto" v-model="s.heading" :placeholder="t('ac.headingPh')" />
      </div>

      <div>
        <label for="ac-text">{{ t("ac.text") }}</label>
        <textarea id="ac-text" dir="auto" rows="9" v-model="s.text" />
        <p class="hint">{{ t(`ac.textHint.${s.mode}`) }}</p>
        <button v-if="s.mode !== 'nth'" class="small" @click="startFromSkeleton">{{ t("ac.skeleton") }}</button>
      </div>

      <div class="checklist" v-if="check.units.length">
        <p class="hint">{{ t("ac.found") }}</p>
        <div class="chips" dir="auto">
          <span
            v-for="(u, i) in check.units"
            :key="i"
            :class="['chip', u.expected == null ? 'extra' : u.ok ? 'good' : 'bad']"
            :title="u.expected != null && !u.ok ? t('ac.shouldBe', { letter: u.expected }) : ''"
          >{{ u.letter }}<small v-if="u.expected != null && !u.ok">{{ lang === "he" ? "←" : "→" }}{{ u.expected }}</small></span>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ac-hint">{{ t("ac.hint") }}</label>
          <select id="ac-hint" v-model="s.hint">
            <option value="none">{{ t("ac.hintNone") }}</option>
            <option value="gentle">{{ t("ac.hintGentle") }}</option>
            <option value="explicit">{{ t("ac.hintExplicit") }}</option>
          </select>
        </div>
        <div>
          <label for="ac-paper">{{ t("ac.paper") }}</label>
          <select id="ac-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ac.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : check.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("ac.summary", { n: check.target.length }) }}</p>
        <p v-for="(p, i) in check.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
    </aside>

    <main class="pages">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.heading || sheetT('ac.sheet.title')" :label="t('ac.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.pt}pt` }">
          <div class="text"><template v-for="(r, i) in pieces" :key="i">{{ r.text }}</template></div>
          <p v-if="hintText" class="hint-line">{{ hintText }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('ac.sheet.keyTitle')" :label="t('ac.pageKey')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.pt}pt` }">
          <p class="key-msg"><b>{{ sheetT("ac.sheet.message") }}</b> {{ input.message.trim() }}</p>
          <p class="key-how">{{ sheetT(`ac.sheet.keyHow.${input.mode}`, { n: input.n }) }}</p>
          <div class="text"><template v-for="(r, i) in pieces" :key="i"><mark v-if="r.mark" :class="{ off: !r.mark.ok }">{{ r.text }}</mark><template v-else>{{ r.text }}</template></template></div>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
textarea {
  font-family: inherit;
  line-height: 1.5;
}
button.small {
  margin-top: 6px;
  padding: 5px 10px;
  font-size: 13px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.chip {
  min-width: 26px;
  padding: 2px 6px;
  border-radius: 6px;
  text-align: center;
  font-weight: 700;
  font-size: 14px;
  border: 1px solid var(--border);
}
.chip small {
  font-weight: 600;
  margin-inline-start: 2px;
}
.chip.good {
  background: #e3f1e8;
  color: var(--ok);
}
.chip.bad {
  background: #fdecea;
  color: var(--err);
}
.chip.extra {
  color: var(--muted);
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4mm;
  font-family: "Heebo", Arial, sans-serif;
}
.body p {
  margin: 0;
}
.text {
  white-space: pre-wrap;
  line-height: 1.7;
}
.hint-line {
  font-style: italic;
  font-size: 0.85em;
  color: #333;
  text-align: center;
}
.key-msg {
  font-size: 1.1em;
}
.key-how {
  font-size: 0.85em;
  color: #444;
}
mark {
  background: #ffe066;
  font-weight: 700;
  outline: 0.3mm solid #b8860b;
  border-radius: 0.5mm;
}
mark.off {
  background: #f8b4b4;
}
</style>
