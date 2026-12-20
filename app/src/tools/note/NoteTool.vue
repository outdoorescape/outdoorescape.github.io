<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, reset, flush } = useToolSettings(props.settingsKey || "outdoorescape.note.v1", () => ({
  icon: "🏆",
  heading: t("nt.defaultHeading"),
  text: t("nt.defaultText"),
  message: "",
  paper: "A5",
}));
usePageSize(() => s.paper);

const rtl = computed(() => /[\u0590-\u05FF]/.test(input.heading + input.text) || (!input.text && lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));

// Paragraphs, each a list of plain and bold runs (never HTML).
const paragraphs = computed(() =>
  String(input.text || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.split(/\*\*(.+?)\*\*/s).map((text, i) => ({ text, bold: i % 2 === 1 }))),
);

const frame = computed(() => sheetGeometry(input.paper));
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 4;
  const chars = String(input.text || "").length + 40 * paragraphs.value.length;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - 30;
  // As large as fits: area per character at a given size, roughly.
  const fit = Math.sqrt((w * h) / Math.max(1, chars) / (0.55 * 1.7 * PT_TO_MM * PT_TO_MM));
  return { top, pt: Math.max(9, Math.min(f.maxPt * 1.25, fit)) };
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
        <h2>{{ t("nt.title") }}</h2>
        <p class="sub">{{ t("nt.intro") }}</p>
      </div>

      <div class="row">
        <div class="icon-field">
          <label for="nt-icon">{{ t("nt.icon") }}</label>
          <input id="nt-icon" type="text" v-model="s.icon" />
        </div>
        <div>
          <label for="nt-paper">{{ t("nt.paper") }}</label>
          <select id="nt-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="nt-heading">{{ t("nt.heading") }}</label>
        <input id="nt-heading" type="text" dir="auto" v-model="s.heading" />
      </div>

      <div>
        <label for="nt-text">{{ t("nt.text") }}</label>
        <textarea id="nt-text" dir="auto" rows="9" v-model="s.text" />
        <p class="hint">{{ t("nt.textHint") }}</p>
      </div>

      <div>
        <label for="nt-msg">{{ t("nt.message") }}</label>
        <input id="nt-msg" type="text" dir="auto" v-model="s.message" />
        <p class="hint">{{ t("nt.messageHint") }}</p>
      </div>

      <div class="buttons">
        <button class="primary" @click="print">{{ t("common.print") }}</button>
        <button @click="reset">{{ t("common.reset") }}</button>
      </div>
    </aside>

    <main class="pages">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.heading" :label="t('nt.page')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${layout.pt}pt` }">
          <div v-if="input.icon" class="big-icon">{{ input.icon }}</div>
          <p v-for="(p, i) in paragraphs" :key="i"><template v-for="(r, k) in p" :key="k"><b v-if="r.bold">{{ r.text }}</b><template v-else>{{ r.text }}</template></template></p>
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
.icon-field input {
  font-size: 20px;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4mm;
  font-family: "Frank Ruhl Libre", "David", serif;
  text-align: center;
  line-height: 1.6;
}
.body p {
  margin: 0;
  white-space: pre-line;
}
.big-icon {
  font-size: 2.6em;
  line-height: 1;
}
</style>
