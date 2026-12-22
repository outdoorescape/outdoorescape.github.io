<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planJumble, written } from "./jumble.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const EXAMPLES = {
  he: { answer: "חול", words: "נחש = זוחל בין הסלעים\nואדי = נחל שמתמלא רק בחורף\nגמל = הולך במדבר שבוע בלי לשתות" },
  en: { answer: "WELL", words: "WIND = it moves the dunes\nTENT = where you sleep at camp\nCAMEL = it crosses the desert\nPALM = a tree at the oasis" },
};
const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.jumble.v1", () => ({
  ...EXAMPLES[lang.value],
  mixOrder: false,
  title: "",
  instructions: "",
  paper: "A5",
  landscape: false,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper, () => s.landscape);

const plan = computed(() => planJumble({ answer: input.answer, words: input.words, seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
// The sheet in the language of the words.
const sheetLang = computed(() => (/[\u0590-\u05ff]/.test(input.answer + input.words) ? "he" : "en"));
const sheetDir = computed(() => (sheetLang.value === "he" ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(sheetLang.value, key, params);
const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const title = computed(() => input.title.trim() || sheetT("jb.sheet.title"));
const how = computed(() => input.instructions.trim() || sheetT(input.mixOrder ? "jb.sheet.howMixed" : "jb.sheet.how"));

// Mixed order: the words shuffled, and each circle numbered with its place
// in the answer.
const items = computed(() => {
  const list = plan.value.items.map((it) => ({ ...it, n: it.letter + 1 }));
  if (!input.mixOrder) return list;
  const seed = (parseInt(input.seed, 10) || 1) * 31;
  return list
    .map((it, i) => ({ it, k: Math.sin(seed + i * 12.9898) * 43758.5453 % 1 }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.it);
});

const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - 18;
  const longest = Math.max(...plan.value.items.map((it) => it.word.length), plan.value.answer.length, 1);
  const clues = plan.value.items.some((it) => it.clue);
  // A row: the mixed letters, an arrow, the squares; with a clue above it.
  const rows = plan.value.items.length + 1.6;
  const box = Math.min(9, (w - 16) / (longest * 2 * 1.12 + 1.5), h / (rows * (clues ? 2.1 : 1.6)));
  return { top, w, box, font: box * 0.62 };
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
        <h1>{{ t("jb.title") }}</h1>
        <p class="sub">{{ t("jb.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="jb-answer">{{ t("jb.answer") }}</label>
        <input id="jb-answer" type="text" dir="auto" v-model="s.answer" />
      </div>
      <div>
        <label for="jb-words">{{ t("jb.words") }}</label>
        <textarea id="jb-words" rows="6" dir="auto" v-model="s.words" />
        <p class="hint">{{ t("jb.wordsHint") }}</p>
      </div>
      <div class="checks">
        <label><input type="checkbox" v-model="s.mixOrder" /> {{ t("jb.mixOrder") }}</label>
      </div>
      <div>
        <label for="jb-how">{{ t("jb.instructions") }}</label>
        <input id="jb-how" type="text" dir="auto" v-model="s.instructions" :placeholder="how" />
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="jb-paper">{{ t("jb.paper") }}</label>
          <select id="jb-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        </div>
      </div>
      <div>
        <label for="jb-title">{{ t("jb.sheetTitle") }}</label>
        <input id="jb-title" type="text" dir="auto" v-model="s.title" :placeholder="sheetT('jb.sheet.title')" />
      </div>
      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("jb.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("jb.remix") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("jb.summary", { n: plan.items.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("jb.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="role in input.answerKey ? ['puzzle', 'key'] : ['puzzle']" :key="role" :role="role" :geo="frame" :dir="sheetDir"
        :title="role === 'key' ? sheetT('jb.sheet.keyTitle') : title" :label="role === 'key' ? t('jb.pageKey') : t('jb.pagePuzzle')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w), fontSize: mm(layout.font) }">
          <p class="how">{{ how }}</p>
          <div v-for="(it, k) in items" :key="k" class="item" :style="{ marginTop: mm(layout.box * (it.clue ? 0.35 : 0.45)) }">
            <p v-if="it.clue" class="clue">{{ it.clue }}</p>
            <div class="line">
              <span class="tiles">
                <span v-for="(c, j) in it.mixed" :key="j" class="tile" :style="{ width: mm(layout.box), height: mm(layout.box) }">{{ c }}</span>
              </span>
              <span class="arrow" aria-hidden="true">{{ sheetDir === "rtl" ? "←" : "→" }}</span>
              <span class="squares">
                <span
                  v-for="(c, j) in it.word" :key="j"
                  :class="['sq', { ring: j === it.circle }]"
                  :style="{ width: mm(layout.box), height: mm(layout.box) }"
                >
                  <template v-if="role === 'key'">{{ written(it.word)[j] }}</template>
                  <sub v-if="j === it.circle && input.mixOrder" class="n">{{ it.n }}</sub>
                </span>
              </span>
            </div>
          </div>
          <div class="final" :style="{ marginTop: mm(layout.box * 0.9) }">
            <b>{{ sheetT("jb.sheet.answer") }}</b>
            <span class="squares">
              <span v-for="(c, j) in plan.answer" :key="j" class="sq ring" :style="{ width: mm(layout.box), height: mm(layout.box) }">
                <template v-if="role === 'key'">{{ written(plan.answer)[j] }}</template>
                <sub v-if="input.mixOrder" class="n">{{ j + 1 }}</sub>
              </span>
            </span>
          </div>
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: "Heebo", Arial, sans-serif;
}
.how {
  margin: 0 0 1mm;
  text-align: center;
  font-size: 11pt;
  line-height: 1.35;
}
.item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.clue {
  margin: 0 0 0.6mm;
  font-size: 9pt;
  color: #444;
}
.line,
.final {
  display: flex;
  align-items: center;
  gap: 3mm;
}
.tiles,
.squares {
  display: flex;
  gap: 0.9mm;
}
.tile,
.sq {
  box-sizing: border-box;
  display: grid;
  place-items: center;
  font-weight: 700;
  position: relative;
}
.tile {
  border: 0.35mm solid #888;
  border-radius: 1mm;
  background: #f1f1f1;
}
.sq {
  border-bottom: 0.45mm solid #222;
  color: #c0392b;
}
.sq.ring {
  border: 0.45mm solid #222;
  border-radius: 50%;
}
.arrow {
  color: #666;
}
.n {
  position: absolute;
  bottom: -0.5mm;
  inset-inline-end: -1.8mm;
  font-size: 7pt;
  color: #333;
  font-weight: 600;
}
</style>
