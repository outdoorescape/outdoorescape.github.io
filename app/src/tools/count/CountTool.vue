<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import PhoneOption from "../../components/PhoneOption.vue";
import { lang, t } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { LEVELS, planCount, SETS } from "./count.js";
import { countDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.count.v1", () => countDefaults(lang.value));

usePageSize(() => s.paper, () => s.landscape);

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const sheetDir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));
const title = computed(() => input.title.trim() || t("cn.sheet.title"));
const plan = computed(() => planCount({ code: input.code, level: input.level, set: input.set, seed: Math.max(1, parseInt(input.seed, 10) || 1) }));
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));

// The code strip on top, then the boxes or the picture, then what to do.
const layout = computed(() => {
  const f = frame.value;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 3;
  const w = f.frameW - 2 * f.mark;
  const n = plan.value.items.length || 1;
  const slot = Math.min(22, (w - 4 * n) / n);
  const stripMm = slot * 2 + 6;
  const askMm = 10;
  const h = f.frameH - top - f.mark - stripMm - askMm - 4;
  // Easy: a box for each thing, in the rows and columns that make them biggest.
  let cols = 1;
  let box = 0;
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c);
    const size = Math.min((w - (c - 1) * 4) / c, (h - (r - 1) * 4) / r);
    if (size > box) [cols, box] = [c, size];
  }
  // Medium and hard: one picture with everything.
  const cell = plan.value.cols ? Math.min(w / plan.value.cols, h / plan.value.rows) : 0;
  return { top, w, h, slot, stripMm, askMm, cols, box, cell, sceneW: cell * (plan.value.cols || 0), sceneH: cell * (plan.value.rows || 0) };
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
        <h1>{{ t("cn.title") }}</h1>
        <p class="sub">{{ t("cn.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="cn-code">{{ t("cn.code") }}</label>
        <input id="cn-code" type="text" inputmode="numeric" dir="ltr" v-model="s.code" maxlength="6" />
        <p class="hint">{{ t("cn.codeHint") }}</p>
      </div>

      <div class="row">
        <div>
          <label for="cn-level">{{ t("cn.level") }}</label>
          <select id="cn-level" v-model="s.level">
            <option v-for="l in LEVELS" :key="l" :value="l">{{ t(`cn.level.${l}`) }}</option>
          </select>
        </div>
        <div>
          <label for="cn-set">{{ t("cn.set") }}</label>
          <select id="cn-set" v-model="s.set">
            <option v-for="(list, k) in SETS" :key="k" :value="k">{{ list.slice(0, 3).join(" ") }} {{ t(`cn.set.${k}`) }}</option>
          </select>
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="cn-paper">{{ t("cn.paper") }}</label>
          <select id="cn-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
        <div class="checks">
          <label><input type="checkbox" v-model="s.landscape" /> {{ t("cn.landscape") }}</label>
        </div>
      </div>

      <div>
        <label for="cn-title">{{ t("cn.sheetTitle") }}</label>
        <input id="cn-title" type="text" dir="auto" v-model="s.title" :placeholder="t('cn.sheet.title')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("cn.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="ok ? 'ok' : 'err'">
        <p v-if="ok">{{ t("cn.summary", { n: plan.items.length }) }}</p>
        <p v-for="(p, i) in plan.problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>
      <p class="print-tip">{{ t("cn.tip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet v-for="role in input.answerKey ? ['puzzle', 'key'] : ['puzzle']" :key="role" :role="role" :geo="frame" :dir="sheetDir"
        :title="role === 'key' ? t('cn.sheet.keyTitle') : title" :label="role === 'key' ? t('cn.pageKey') : t('cn.pagePuzzle')">
        <div class="body" :style="{ top: mm(layout.top), left: mm(frame.mark), width: mm(layout.w) }">
          <!-- The code, in the lock's own order: left to right, whatever the language. -->
          <div class="strip" dir="ltr" :style="{ height: mm(layout.stripMm) }">
            <div v-for="(it, k) in plan.items" :key="k" class="slot" :style="{ width: mm(layout.slot) }">
              <span class="what" :style="{ fontSize: mm(layout.slot * 0.62), height: mm(layout.slot) }">{{ it.emoji }}</span>
              <span class="digit" :style="{ height: mm(layout.slot), fontSize: mm(layout.slot * 0.6) }">{{ role === "key" ? it.count : "" }}</span>
            </div>
            <span class="lock" :style="{ fontSize: mm(layout.slot * 0.7) }">🔒</span>
          </div>
          <p class="ask" :style="{ height: mm(layout.askMm) }">{{ t(`cn.sheet.ask.${plan.level}`) }}</p>

          <!-- The picture, for the phone's card (phone.js); not on the answer page. -->
          <div v-if="plan.boxes" class="boxes" dir="ltr" :data-fig="role === 'puzzle' ? 'pic' : undefined" :style="{ gridTemplateColumns: `repeat(${layout.cols}, ${mm(layout.box)})` }">
            <div v-for="(box, k) in plan.boxes" :key="k" class="box" :style="{ width: mm(layout.box), height: mm(layout.box) }">
              <span
                v-for="(th, j) in box"
                :key="j"
                class="thing"
                :style="{ left: `${th.x * 100}%`, top: `${th.y * 100}%`, fontSize: mm((layout.box / 3) * 0.62 * th.size), transform: `translate(-50%, -50%) rotate(${th.turn}deg)` }"
              >{{ th.emoji }}</span>
              <b v-if="role === 'key'" class="tally">{{ plan.items[k].count }}</b>
            </div>
          </div>
          <div v-else class="box scene" :data-fig="role === 'puzzle' ? 'pic' : undefined" :style="{ width: mm(layout.sceneW), height: mm(layout.sceneH) }">
            <span
              v-for="(th, j) in plan.scene"
              :key="j"
              class="thing"
              :style="{ left: `${th.x * 100}%`, top: `${th.y * 100}%`, fontSize: mm(layout.cell * 0.66 * th.size), transform: `translate(-50%, -50%) rotate(${th.turn}deg)` }"
            >{{ th.emoji }}</span>
          </div>
          <p v-if="role === 'key'" class="key-answer" dir="ltr">🔒 {{ plan.digits }}</p>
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
}
.strip {
  display: flex;
  align-items: center;
  gap: 4mm;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.what,
.thing,
.lock {
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
  line-height: 1;
}
.what {
  display: grid;
  place-items: center;
}
.digit {
  box-sizing: border-box;
  width: 100%;
  border: 0.6mm solid #222;
  border-radius: 2mm;
  display: grid;
  place-items: center;
  font: 700 1em "Heebo", Arial, sans-serif;
  color: #c0392b;
}
.ask {
  margin: 0;
  display: grid;
  place-items: center;
  font: 12pt "Heebo", Arial, sans-serif;
  color: #333;
}
.boxes {
  display: grid;
  gap: 4mm;
  justify-content: center;
}
.box {
  position: relative;
  box-sizing: border-box;
  border: 0.5mm solid #444;
  border-radius: 4mm;
}
.thing {
  position: absolute;
}
.tally {
  position: absolute;
  inset-inline-end: 2mm;
  bottom: 1mm;
  font: 700 16pt "Heebo", Arial, sans-serif;
  color: #c0392b;
}
.key-answer {
  margin: 3mm 0 0;
  font: 700 16pt "Heebo", Arial, sans-serif;
  letter-spacing: 2mm;
}
</style>
