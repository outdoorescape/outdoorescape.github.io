<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { LEVELS, MAX_ROWS, MIN_ROWS, planPyramid, topRange } from "./pyramid.js";
import { pyramidDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.pyramid.v1", () => pyramidDefaults(lang.value));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const title = computed(() => input.title.trim() || t("py.sheet.title"));
const how = computed(() => input.instructions.trim() || t("py.sheet.how"));
const plan = computed(() =>
  planPyramid({ code: input.code, rows: input.rows, level: input.level, seed: Math.max(1, parseInt(input.seed, 10) || 1) }),
);
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const range = computed(() => topRange(Math.max(MIN_ROWS, Math.min(MAX_ROWS, parseInt(s.rows, 10) || 4))));

// Bricks as wide as fits; each row sits half a brick in from the one below.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const w = f.frameW - 2 * f.mark;
  const howMm = 14;
  const h = f.frameH - top - f.mark - howMm - 6;
  const n = plan.value.n;
  const bw = Math.min(34, w / n, h / (n * 0.62));
  const bh = bw * 0.62;
  const longest = String(Math.max(...plan.value.rows.flat(), 1)).length;
  return { top, w, howMm, n, bw, bh, font: Math.min(bh * 0.55, bw / (longest * 0.62 + 0.4)) };
});
const bricks = computed(() =>
  plan.value.rows.flatMap((row, r) =>
    row.map((v, i) => ({
      key: `${r},${i}`,
      v,
      given: plan.value.given.includes(`${r},${i}`),
      top: r === plan.value.n - 1,
      x: (r / 2 + i) * layout.value.bw,
      y: (plan.value.n - 1 - r) * layout.value.bh,
    })),
  ),
);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("py.title") }}</h1>
        <p class="sub">{{ t("py.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="py-code">{{ t("py.code") }}</label>
          <input id="py-code" type="text" inputmode="numeric" dir="ltr" v-model="s.code" maxlength="5" />
        </div>
        <div>
          <label for="py-rows">{{ t("py.rows") }}</label>
          <input id="py-rows" type="number" :min="MIN_ROWS" :max="MAX_ROWS" v-model="s.rows" />
        </div>
      </div>
      <p class="hint">{{ t("py.codeHint", { lo: range[0], hi: range[1] }) }}</p>

      <div>
        <label for="py-level">{{ t("py.level") }}</label>
        <select id="py-level" v-model="s.level">
          <option v-for="l in LEVELS" :key="l" :value="l">{{ t(`py.level.${l}`) }}</option>
        </select>
      </div>

      <div>
        <label for="py-how">{{ t("py.instructions") }}</label>
        <input id="py-how" type="text" dir="auto" v-model="s.instructions" :placeholder="t('py.sheet.how')" />
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="py-paper">{{ t("py.paper") }}</label>
          <select id="py-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="py-title">{{ t("py.sheetTitle") }}</label>
        <input id="py-title" type="text" dir="auto" v-model="s.title" :placeholder="t('py.sheet.title')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("py.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("py.other") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : plan.problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("py.summary", { n: plan.given.length, all: bricks.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("py.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="role in input.answerKey ? ['puzzle', 'key'] : ['puzzle']" :key="role" :role="role" :geo="frame" :dir="sheetDir"
        :title="role === 'key' ? t('py.sheet.keyTitle') : title" :label="role === 'key' ? t('py.pageKey') : t('py.pagePuzzle')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <p class="how" :style="{ minHeight: mm(layout.howMm) }">{{ how }}</p>
          <div class="pyramid" dir="ltr" :style="{ width: mm(layout.n * layout.bw), height: mm(layout.n * layout.bh) }">
            <div
              v-for="b in bricks" :key="b.key"
              :class="['brick', { given: b.given, top: b.top }]"
              :style="{ left: mm(b.x), top: mm(b.y), width: mm(layout.bw), height: mm(layout.bh), fontSize: mm(layout.font) }"
            >
              <template v-if="b.given">{{ b.v }}</template>
              <span v-else-if="role === 'key'" class="found">{{ b.v }}</span>
              <span v-else-if="b.top" class="lock">🔒</span>
            </div>
          </div>
          <p v-if="role === 'key'" class="key-answer" dir="ltr">🔒 {{ plan.top }}</p>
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
  margin: 0 0 2mm;
  text-align: center;
  font-size: 12pt;
  line-height: 1.35;
}
.pyramid {
  position: relative;
}
.brick {
  position: absolute;
  box-sizing: border-box;
  border: 0.5mm solid #222;
  background: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.brick.top {
  border-width: 0.9mm;
  background: #fff7d6;
}
.found {
  color: #c0392b;
  font-weight: 500;
}
.lock {
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
  font-size: 0.6em;
  opacity: 0.5;
}
.key-answer {
  margin: 3mm 0 0;
  font: 700 18pt "Heebo", Arial, sans-serif;
}
</style>
