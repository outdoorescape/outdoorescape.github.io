<script setup>
import { computed, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import PhoneOption from "../../components/PhoneOption.vue";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { useFillCard } from "../../print/fillCard.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { noteDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.note.v1", () => noteDefaults(lang.value));
usePageSize(() => s.paper, () => !!s.landscape);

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

const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
// The body fills the card down to the bottom marks; its text grows to fill it.
const bodyStyle = computed(() => ({
  top: mm(frame.value.titlePt * PT_TO_MM * 1.9 + frame.value.mark + 4),
  bottom: mm(frame.value.mark + 1),
  left: mm(frame.value.mark),
  right: mm(frame.value.mark),
}));
const root = ref(null);
useFillCard(
  root,
  () => ({ min: 7, max: frame.value.maxPt * 1.8 }),
  () => [input, frame.value],
);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool" ref="root">
    <aside class="panel">
      <div>
        <h1>{{ t("nt.title") }}</h1>
        <p class="sub">{{ t("nt.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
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

      <div class="checks">
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print">{{ t("common.print") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>
    </aside>

    <main class="pages">
      <PrintSheet :geo="frame" :dir="sheetDir" :title="input.heading" :label="t('nt.page')">
        <div class="body fit" :style="bodyStyle">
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
  justify-content: center;
  overflow: hidden;
  gap: 0.7em;
  font-family: var(--card-font);
  color: var(--card-ink);
  text-align: center;
  line-height: 1.6;
}
.body p {
  margin: 0;
  white-space: pre-line;
}
.body b {
  color: var(--card-accent);
}
.big-icon {
  font-size: 2.6em;
  line-height: 1;
}
</style>
