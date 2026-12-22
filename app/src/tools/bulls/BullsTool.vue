<script setup>
import { computed, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t, tIn } from "../../i18n.js";
import { useFillCard } from "../../print/fillCard.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { planBulls, splitClues } from "./bulls.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.bulls.v1", () => ({
  message: "3704", // the code
  source: "made", // made: the studio picks the tries | own: the organiser's
  own: "",
  level: "medium",
  style: "words", // words | pegs
  cards: 1,
  heading: "",
  answerKey: true,
  phone: false,
  paper: "A6",
  landscape: true, // a short card, like the Timna ones
  seed: 1,
}));
usePageSize(() => s.paper, () => !!s.landscape);

const plan = computed(() =>
  planBulls({
    code: input.message,
    own: input.own,
    useOwn: input.source === "own",
    level: input.level,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const warnings = computed(() => plan.value.problems.filter((p) => p.level !== "error"));
const len = computed(() => plan.value.code.length);

const rtl = computed(() => lang.value === "he");
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);
const title = computed(() => String(input.heading || "").trim() || sheetT("bc.sheet.title"));

const groups = computed(() => (ok.value ? splitClues(plan.value.clues, Math.max(1, parseInt(input.cards, 10) || 1)) : []));
const numbered = computed(() => {
  let n = 0;
  return groups.value.map((g) => g.map((c) => ({ ...c, n: ++n })));
});

function ownFromMade() {
  const made = planBulls({ code: input.message, level: input.level, seed: Math.max(1, parseInt(input.seed, 10) || 1) });
  s.own = made.clues.map((c) => c.guess).join("\n");
  s.source = "own";
}

const frame = computed(() => sheetGeometry(input.paper, !!input.landscape));
const layout = computed(() => {
  const f = frame.value;
  return { textPt: f.maxPt, top: f.titlePt * PT_TO_MM * 1.9 + f.mark + 4 };
});
// The body fills the card down to the bottom marks; its text grows to fill it.
const bodyStyle = computed(() => ({
  top: mm(layout.value.top),
  bottom: mm(frame.value.mark + 1),
  left: mm(frame.value.mark),
  right: mm(frame.value.mark),
}));
const root = ref(null);
useFillCard(
  root,
  () => ({ min: 6.5, max: frame.value.maxPt * 1.9 }),
  () => [input, frame.value, plan.value.clues],
);

const pegs = (c) => "●".repeat(c.bulls) + "○".repeat(c.cows) || "–";

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool" ref="root">
    <aside class="panel">
      <div>
        <h1>{{ t("bc.title") }}</h1>
        <p class="sub">{{ t("bc.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="bc-msg">{{ t("bc.code") }}</label>
          <input id="bc-msg" type="text" dir="ltr" inputmode="numeric" v-model="s.message" />
        </div>
        <div>
          <label for="bc-paper">{{ t("bc.paper") }}</label>
          <select id="bc-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>
      <p class="hint">{{ t("bc.codeHint") }}</p>

      <div class="row">
        <div>
          <label for="bc-source">{{ t("bc.source") }}</label>
          <select id="bc-source" v-model="s.source">
            <option value="made">{{ t("bc.sourceMade") }}</option>
            <option value="own">{{ t("bc.sourceOwn") }}</option>
          </select>
        </div>
        <div v-if="s.source !== 'own'">
          <label for="bc-level">{{ t("bc.level") }}</label>
          <select id="bc-level" v-model="s.level">
            <option value="easy">{{ t("bc.levelEasy") }}</option>
            <option value="medium">{{ t("bc.levelMedium") }}</option>
            <option value="hard">{{ t("bc.levelHard") }}</option>
          </select>
        </div>
      </div>

      <div v-if="s.source === 'own'">
        <label for="bc-own">{{ t("bc.own") }}</label>
        <textarea id="bc-own" dir="ltr" rows="6" v-model="s.own" spellcheck="false" />
        <p class="hint">{{ t("bc.ownHint") }}</p>
        <button class="small" @click="ownFromMade">{{ t("bc.ownFrom") }}</button>
      </div>

      <div class="row">
        <div>
          <label for="bc-style">{{ t("bc.style") }}</label>
          <select id="bc-style" v-model="s.style">
            <option value="words">{{ t("bc.styleWords") }}</option>
            <option value="pegs">{{ t("bc.stylePegs") }}</option>
          </select>
        </div>
        <div>
          <label for="bc-cards">{{ t("bc.cards") }}</label>
          <select id="bc-cards" v-model.number="s.cards">
            <option :value="1">{{ t("bc.cardsOne") }}</option>
            <option v-for="n in [2, 3]" :key="n" :value="n">{{ t("bc.cardsN", { n }) }}</option>
          </select>
        </div>
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("bc.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="s.source !== 'own'" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : warnings.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("bc.summary", { n: plan.clues.length, len }) }}</p>
        <p v-if="plan.clues.length" class="left">
          {{ t("bc.left") }} <bdi dir="ltr">{{ plan.left.join(" → ") }}</bdi>
        </p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("bc.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="(g, k) in numbered" :key="k"
        :geo="frame" :dir="sheetDir" :title="title"
        :label="numbered.length > 1 ? t('bc.pageCard', { n: k + 1 }) : t('bc.pagePuzzle')"
      >
        <div class="body fit" :style="bodyStyle">
          <p>{{ k === 0 ? sheetT("bc.sheet.rules", { len }) : sheetT("bc.sheet.more") }}</p>
          <p v-if="input.style === 'pegs'" class="small">{{ sheetT("bc.sheet.pegs") }}</p>
          <table class="tries">
            <tr v-for="c in g" :key="c.n">
              <td class="num">{{ c.n }}</td>
              <td class="guess"><span v-for="(d, i) in c.guess" :key="i" class="digit">{{ d }}</span></td>
              <td class="fb" :class="{ pegs: input.style === 'pegs' }">
                {{ input.style === "pegs" ? pegs(c) : sheetT("bc.sheet.feedback", c) }}
              </td>
            </tr>
          </table>
          <template v-if="k === numbered.length - 1">
            <p v-if="numbered.length > 1">{{ sheetT("bc.sheet.collect") }}</p>
            <div class="answer"><span v-for="i in len" :key="i" class="box"></span></div>
          </template>
          <p v-else>{{ sheetT("bc.sheet.keep") }}</p>
          <p v-if="numbered.length > 1" class="small">{{ sheetT("bc.sheet.cardKofN", { k: k + 1, n: numbered.length }) }}</p>
        </div>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('bc.sheet.keyTitle')" :label="t('bc.pageKey')"
      >
        <div class="body fit" data-fit-group="key" :data-fit-max="frame.maxPt * 1.15" :style="bodyStyle">
          <p><b>{{ sheetT("bc.sheet.keyCode") }}</b> <bdi dir="ltr">{{ plan.code }}</bdi></p>
          <table class="tries">
            <tr v-for="(c, i) in plan.clues" :key="i">
              <td class="num">{{ i + 1 }}</td>
              <td class="guess"><span v-for="(d, j) in c.guess" :key="j" class="digit" :class="{ bull: plan.code[j] === d, cow: plan.code[j] !== d && plan.code.includes(d) }">{{ d }}</span></td>
              <td class="fb small">{{ sheetT("bc.sheet.keyLeft", { n: plan.left[i] }) }}</td>
            </tr>
          </table>
          <p class="small">{{ sheetT("bc.sheet.keyHow") }}</p>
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
  font-family: ui-monospace, monospace;
  letter-spacing: 0.15em;
}
button.small {
  margin-top: 6px;
  padding: 5px 10px;
  font-size: 13px;
}
.left bdi {
  font-variant-numeric: tabular-nums;
}
.body {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  gap: 0.5em;
  font-family: var(--card-font);
  color: var(--card-ink);
  text-align: center;
}
.body p {
  margin: 0;
}
.small {
  font-size: 0.8em;
  color: #444;
}
.tries {
  border-collapse: separate;
  border-spacing: 0 0.35em;
}
.tries td {
  vertical-align: middle;
  padding: 0 0.3em;
}
.num {
  font-size: 0.8em;
  color: #555;
}
.guess {
  white-space: nowrap;
  direction: ltr;
}
.digit {
  display: inline-block;
  width: 1.55em;
  height: 1.75em;
  line-height: 1.75em;
  margin: 0 0.1em;
  border: 0.35mm solid var(--card-slot-rule);
  background: var(--card-digit-bg);
  color: var(--card-digit-ink);
  border-radius: 0.25em;
  font-weight: 800;
  font-size: 1.15em;
  font-family: ui-monospace, "DejaVu Sans Mono", monospace;
  text-align: center;
}
.digit.bull {
  background: var(--card-accent);
  color: #fff;
}
.digit.cow {
  background: var(--card-tint);
  color: var(--card-ink);
}
/* The feedback, on desert cards in a light strip as on the Timna safe. */
.fb {
  background: var(--card-panel);
  border-radius: 0.4em;
  padding-block: 0.2em !important;
  text-align: start;
  font-size: 0.9em;
  max-width: 16em;
}
.fb.pegs {
  font-size: 1.3em;
  letter-spacing: 0.2em;
}
.answer {
  display: flex;
  gap: 0.4em;
  direction: ltr;
}
.box {
  width: 1.9em;
  height: 2.1em;
  background: var(--card-slot-bg);
  border: 0.45mm solid var(--card-slot-rule);
  border-radius: 0.3em;
}
</style>
