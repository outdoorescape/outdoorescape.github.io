<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { handAngles, LEVELS, planClocks, READS, timeText } from "./clocks.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.clocks.v1", () => ({
  code: "4709",
  read: "hour",
  lock: 4,
  level: "medium",
  numbers: true,
  title: "",
  instructions: "",
  paper: "A5",
  landscape: true,
  answerKey: true,
  phone: false,
  seed: 1,
}));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const title = computed(() => input.title.trim() || t("ck.sheet.title"));
const plan = computed(() =>
  planClocks({
    code: input.code,
    read: input.read,
    level: input.level,
    lock: parseInt(input.lock, 10) || 0,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
  }),
);
const how = computed(() => {
  if (input.instructions.trim()) return input.instructions.trim();
  if (input.read === "time") return t("ck.sheet.how.clock", { pad: !!plan.value.clocks[0]?.pad });
  if (input.read === "asis") return t("ck.sheet.how.asis");
  return t(`ck.sheet.how.${input.level === "easy" ? "easy" : "time"}`);
});
const ok = computed(() => !plan.value.problems.length);

// The clocks in the rows and columns that make them biggest, with room under
// each for its number and a box for the digit.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 2;
  const w = f.frameW - 2 * f.mark;
  const howMm = 14;
  const h = f.frameH - top - f.mark - howMm - 4;
  const n = plan.value.clocks.length || 1;
  const gap = 5;
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    // Each clock takes its size, and 0.45 of it again below for the box.
    const size = Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows / 1.45, n === 1 ? 95 : 60);
    if (size > best.size) best = { cols, size };
  }
  return { top, w, howMm, gap, ...best };
});

// The boxes under a clock, small enough for its widest number.
const box = computed(() => Math.min(layout.value.size * 0.3, 16, (layout.value.size * 0.95) / Math.max(...plan.value.clocks.map((c) => c.text.length + 0.5), 1)));

const ticks = Array.from({ length: 60 }, (_, i) => i);
const numerals = Array.from({ length: 12 }, (_, i) => i + 1);
const at = (deg, r) => ({ x: Math.sin((deg * Math.PI) / 180) * r, y: -Math.cos((deg * Math.PI) / 180) * r });

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("ck.title") }}</h1>
        <p class="sub">{{ t("ck.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div class="row">
        <div>
          <label for="ck-code">{{ t("ck.code") }}</label>
          <input id="ck-code" type="text" inputmode="numeric" dir="ltr" v-model="s.code" maxlength="8" />
        </div>
        <div>
          <label for="ck-lock">{{ t("ck.lock") }}</label>
          <select id="ck-lock" v-model.number="s.lock">
            <option :value="3">{{ t("ck.lockN", { n: 3 }) }}</option>
            <option :value="4">{{ t("ck.lockN", { n: 4 }) }}</option>
            <option :value="0">{{ t("ck.lockAny") }}</option>
          </select>
        </div>
      </div>
      <div v-if="s.read !== 'time'" class="row">
        <div>
          <label for="ck-level">{{ t("ck.level") }}</label>
          <select id="ck-level" v-model="s.level">
            <option v-for="l in LEVELS" :key="l" :value="l">{{ t(`ck.level.${l}`) }}</option>
          </select>
        </div>
      </div>

      <fieldset class="reads">
        <legend>{{ t("ck.read") }}</legend>
        <label v-for="r in READS" :key="r"><input type="radio" :value="r" v-model="s.read" /> {{ t(`ck.read.${r}`) }}</label>
      </fieldset>
      <p class="hint">{{ t(`ck.readHint.${s.read}`) }}</p>

      <div class="checks">
        <label><input type="checkbox" v-model="s.numbers" /> {{ t("ck.numbers") }}</label>
      </div>

      <div>
        <label for="ck-how">{{ t("ck.instructions") }}</label>
        <input id="ck-how" type="text" dir="auto" v-model="s.instructions" :placeholder="how" />
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="ck-paper">{{ t("ck.paper") }}</label>
          <select id="ck-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("common.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="ck-title">{{ t("ck.sheetTitle") }}</label>
        <input id="ck-title" type="text" dir="auto" v-model="s.title" :placeholder="t('ck.sheet.title')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("ck.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button v-if="(s.level === 'hard' && s.read !== 'time') || s.read === 'asis'" @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("ck.otherTimes") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok"><bdi>{{ t("ck.summary", { n: plan.clocks.length, times: plan.clocks.map(timeText).join(" · ") }) }}</bdi></p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("ck.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="role in input.answerKey ? ['puzzle', 'key'] : ['puzzle']" :key="role" :role="role" :geo="frame" :dir="sheetDir"
        :title="role === 'key' ? t('ck.sheet.keyTitle') : title" :label="role === 'key' ? t('ck.pageKey') : t('ck.pagePuzzle')"
      >
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <p class="how" :style="{ minHeight: mm(layout.howMm) }">{{ how }}</p>
          <!-- Left to right, like the lock, whatever the language. -->
          <div class="clocks" dir="ltr" :style="{ gridTemplateColumns: `repeat(${layout.cols}, ${mm(layout.size)})`, gap: mm(layout.gap) }">
            <div v-for="(c, k) in plan.clocks" :key="k" class="clock">
              <svg viewBox="-50 -50 100 100" :data-fig="role === 'puzzle' ? `clock-${k + 1}` : undefined" :style="{ width: mm(layout.size), height: mm(layout.size) }">
                <circle r="47" class="face" />
                <line
                  v-for="i in ticks" :key="i"
                  v-bind="{ x1: at(i * 6, i % 5 ? 43 : 39).x, y1: at(i * 6, i % 5 ? 43 : 39).y, x2: at(i * 6, 46).x, y2: at(i * 6, 46).y }"
                  :class="i % 5 ? 'tick' : 'tick big'"
                />
                <template v-if="input.numbers">
                  <text v-for="h in numerals" :key="h" :x="at(h * 30, 31).x" :y="at(h * 30, 31).y" class="num">{{ h }}</text>
                </template>
                <line v-if="c.minute != null" x1="0" y1="6" x2="0" y2="-38" class="hand minute" :transform="`rotate(${handAngles(c.hour, c.minute).minute})`" />
                <line x1="0" y1="5" :x2="0" :y2="c.minute == null ? -34 : -24" class="hand hour" :transform="`rotate(${handAngles(c.hour, c.minute).hour})`" />
                <circle r="3.2" class="pin" />
              </svg>
              <div class="under" :style="{ height: mm(box * 1.3) }">
                <span v-if="plan.clocks.length > 1" class="order">{{ k + 1 }}</span>
                <span class="digits" dir="ltr">
                  <template v-for="(ch, j) in c.text" :key="j">
                    <span v-if="input.read === 'time' && j === c.text.length - 2" class="colon" :style="{ fontSize: mm(box * 0.7) }">:</span>
                    <span class="digit" :style="{ width: mm(box), height: mm(box), fontSize: mm(box * 0.66) }">{{ role === "key" ? ch : "" }}</span>
                  </template>
                </span>
                <span v-if="role === 'key' && input.read !== 'time'" class="time">{{ timeText(c) }}</span>
              </div>
            </div>
          </div>
          <p v-if="role === 'key'" class="key-answer" dir="ltr">🔒 {{ plan.clocks.map((c) => c.text).join("") }}</p>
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
.clocks {
  display: grid;
  justify-content: center;
}
.clock {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.face {
  fill: #fff;
  stroke: #222;
  stroke-width: 2.2;
}
.tick {
  stroke: #444;
  stroke-width: 0.8;
}
.tick.big {
  stroke: #111;
  stroke-width: 2;
}
.num {
  font: 700 11px "Heebo", Arial, sans-serif;
  text-anchor: middle;
  dominant-baseline: central;
  fill: #111;
}
.hand {
  stroke: #111;
  stroke-linecap: round;
}
.hand.hour {
  stroke-width: 5;
}
.hand.minute {
  stroke-width: 2.6;
}
.pin {
  fill: #111;
}
.under {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2mm;
}
.reads {
  border: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 4px;
}
.reads legend {
  font-weight: 600;
  margin-bottom: 4px;
}
.digits {
  display: flex;
  align-items: center;
  gap: 1mm;
}
.colon {
  font-weight: 700;
}
.order {
  font-size: 9pt;
  color: #666;
}
.digit {
  box-sizing: border-box;
  border: 0.5mm solid #222;
  border-radius: 1.5mm;
  display: grid;
  place-items: center;
  font-weight: 700;
  color: #c0392b;
}
.time {
  font-size: 9pt;
  color: #c0392b;
}
.key-answer {
  margin: 3mm 0 0;
  font: 700 18pt "Heebo", Arial, sans-serif;
}
</style>
