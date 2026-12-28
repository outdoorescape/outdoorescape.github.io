<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import SegmentRow from "./SegmentRow.vue";
import HalfRow from "./HalfRow.vue";
import FragmentRow from "./FragmentRow.vue";
import { halfGeometry } from "./halves.js";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, PAPER, sheetGeometry, usePageSize } from "../../print/paper.js";
import { needsFragments, planFragments, planHalves, planSlider, seenAt } from "./slider.js";
import { sliderDefaults } from "./defaults.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.slider.v1", () => sliderDefaults(lang.value));

// Sliders are long: landscape pages.
usePageSize(() => s.paper, () => true);

// Overlay: segments, or fragments of real letters, split at random between
// card and transparency. Hebrew letters don't fit a segment display, so
// "auto" cuts them into fragments (and a Spanish message with Ñ too).
// Window: real letters split into top halves (sleeve) and bottom halves (strip).
const isWindow = computed(() => input.variant === "window");
const isFragments = computed(
  () => !isWindow.value && (input.look === "fragments" || (input.look === "auto" && needsFragments(input.message.trim()))),
);
const plan = computed(() => {
  const opts = { ...input, seed: Math.max(1, parseInt(input.seed, 10) || 1) };
  if (isWindow.value) return planHalves(opts);
  return isFragments.value ? planFragments(opts) : planSlider(opts);
});
const ok = computed(() => !plan.value.problems.some((p) => p.level === "error"));
const frame = computed(() => sheetGeometry(input.paper, true));

const PAD = 5;
const PITCH = 1.6; // place spacing, in character widths
const NUM_H = 5;
const FRAG_PITCH = 1.0; // fragments: place spacing, in font sizes
const geo = computed(() => {
  const n = plan.value.slots.length;
  const places = (plan.value.slider || plan.value.strip).length;
  const avail = frame.value.frameW - 2 * frame.value.mark - 4;
  if (isWindow.value) {
    // Font size: the strip fits the width; the sleeve (panel and two flaps,
    // about 2.1 panels high) fits the height.
    const fitW = (avail - 2 * PAD) / (0.8 * places);
    const fitH = ((frame.value.frameH - 2 * frame.value.mark - 20) / 2.1 - 5.5) / 1.56;
    const fontMm = Math.min(parseFloat(input.size) || Math.min(30, fitH), fitW, fitH);
    return { n, places, fontMm, charW: fontMm * 0.8, half: halfGeometry(fontMm) };
  }
  if (isFragments.value) {
    // One font size per place, the card a little higher than the row.
    const fitW = (avail - 2 * PAD) / (FRAG_PITCH * places);
    const fitH = (frame.value.frameH - 2 * frame.value.mark - 20) / 2.5;
    const fontMm = Math.min(parseFloat(input.size) || Math.min(32, fitH), fitW);
    return { n, places, fontMm, charW: fontMm * 0.84, pitch: fontMm * FRAG_PITCH, vpad: fontMm * 0.3 };
  }
  // The slider is the longest piece: fit it to the page width, and the
  // sleeve (panel plus two flaps, about 6 character widths high) to the height.
  const fitW = (avail - 2 * PAD) / (PITCH * places - (PITCH - 1));
  const fitH = (frame.value.frameH - 2 * frame.value.mark - 20) / 6.5;
  const auto = Math.min(25, fitW, fitH);
  const charW = Math.min(parseFloat(input.size) || auto, fitW);
  const vpad = charW * 0.35;
  return { n, places, charW, pitch: charW * PITCH, vpad };
});

const problems = computed(() => {
  const list = [...plan.value.problems];
  if (ok.value && geo.value.charW < (isWindow.value ? 5 : 6)) list.push({ level: "warning", code: "too-long-slider", charW: geo.value.charW.toFixed(1) });
  return list;
});

const rtl = computed(() => plan.value.font === "hebrew");
const halfW = (count) => count * geo.value.half.pitch + 2 * PAD;
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : sheetLang(input.message, lang.value) === "es" ? "es" : "en", key, params);
const fontLabel = computed(() =>
  isWindow.value
    ? t("slider.fontHalves")
    : isFragments.value
    ? t("slider.fontFragments")
    : t({ digits: "slider.fontDigits", latin: "slider.fontLatin", hebrew: "slider.fontHebrew" }[plan.value.font]),
);

const card = computed(() => plan.value.slots.map((sl) => sl.card));
const fragCard = computed(() => plan.value.slots.map((sl) => ({ char: sl.char, pieces: sl.card })));
const slider = computed(() => plan.value.slider);
const assembled = computed(() => (isWindow.value || isFragments.value ? null : seenAt(plan.value, plan.value.offset)));

// Heights (mm) of the pieces, to stack them on the page.
const stripH = computed(
  () => (isFragments.value ? 1.05 * geo.value.fontMm : 2 * geo.value.charW) + 2 * geo.value.vpad + (input.numbers ? NUM_H : 0),
);
// The sleeve's front panel is the strip's height plus 1 mm of play on each side.
const panelH = computed(() => (isWindow.value ? geo.value.half.panelH : stripH.value + 2));
const flapH = computed(() => panelH.value * 0.55);
const rowW = (count) =>
  isFragments.value ? count * geo.value.pitch + 2 * PAD : count * geo.value.pitch + 2 * PAD - (geo.value.pitch - geo.value.charW);
const centerX = (w) => mm((frame.value.frameW - w) / 2);
const titleMm = computed(() => frame.value.titlePt * 0.3528 * 1.9);

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("slider.title") }}</h1>
        <p class="sub">{{ t("slider.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="sl-msg">{{ t("slider.message") }}</label>
        <input id="sl-msg" type="text" dir="auto" v-model="s.message" />
        <p class="hint">{{ t("slider.messageHint") }}</p>
      </div>

      <div>
        <label for="sl-variant">{{ t("slider.variant") }}</label>
        <select id="sl-variant" v-model="s.variant">
          <option value="overlay">{{ t("slider.overlay") }}</option>
          <option value="window">{{ t("slider.window") }}</option>
        </select>
      </div>

      <div v-if="s.variant === 'overlay'">
        <label for="sl-look">{{ t("slider.look") }}</label>
        <select id="sl-look" v-model="s.look">
          <option value="auto">{{ t("slider.lookAuto") }}</option>
          <option value="segments">{{ t("slider.lookSegments") }}</option>
          <option value="fragments">{{ t("slider.lookFragments") }}</option>
        </select>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="sl-extra">{{ t("slider.extra") }}</label>
          <input id="sl-extra" type="number" min="1" max="20" step="1" v-model.number="s.extra" />
        </div>
        <div>
          <label for="sl-paper">{{ t("slider.paper") }}</label>
          <select id="sl-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="sl-size">{{ t("slider.size") }} <span class="hint">{{ t("slider.sizeHint") }}</span></label>
        <input id="sl-size" type="number" min="4" max="40" step="1" :placeholder="t('grille.auto')" v-model="s.size" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.numbers" /> {{ t("slider.numbers") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("slider.answerKey") }}</label>
        <label><input type="checkbox" v-model="s.phone" /> {{ t("slider.phone") }}</label>
      </div>
      <p v-if="input.phone" class="hint">{{ t("slider.phoneHint") }}</p>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <button @click="s.seed = (parseInt(s.seed, 10) || 1) + 1">{{ t("common.reshuffle") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">
          {{ t("slider.summary", { n: geo.n, places: geo.places, charW: geo.charW.toFixed(1), font: fontLabel }) }}
        </p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t(s.variant === "window" ? "slider.printTipWindow" : "slider.printTipOverlay") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <!-- Overlay: the card, with guide lines for the transparency -->
      <PrintSheet v-if="input.variant === 'overlay'" :geo="frame" :dir="sheetDir" :label="t('slider.pageCard')">
        <div class="rails" :style="{ top: mm(frame.frameH / 2 - stripH / 2), height: mm(stripH), left: mm(frame.mark), right: mm(frame.mark) }" />
        <div class="piece" :style="{ left: centerX(rowW(geo.n)), top: mm(frame.frameH / 2 - stripH / 2) }">
          <FragmentRow
            v-if="isFragments"
            :places="fragCard" :font-mm="geo.fontMm" :pitch="geo.pitch"
            :pad="PAD" :vpad="geo.vpad" :vpad-bottom="geo.vpad + (input.numbers ? NUM_H : 0)" :rtl="rtl" :edge="false"
          />
          <SegmentRow
            v-else
            :display="plan.display" :ink="card" :count="geo.n" :char-w="geo.charW" :pitch="geo.pitch"
            :pad="PAD" :vpad="geo.vpad" :vpad-bottom="geo.vpad + (input.numbers ? NUM_H : 0)" :rtl="rtl" :edge="false"
          />
        </div>
      </PrintSheet>

      <!-- Window: the sleeve, with tops of the letters above one window -->
      <PrintSheet v-else :geo="frame" :dir="sheetDir" :label="t('slider.pageSleeve')">
        <div class="sleeve" :style="{ left: centerX(halfW(geo.n)), top: mm(frame.frameH / 2 - panelH / 2 - flapH) }">
          <div class="flap" :style="{ height: mm(flapH), width: mm(halfW(geo.n)) }">
            <span>{{ sheetT("slider.sheet.fold") }}</span>
          </div>
          <HalfRow :chars="plan.slots" :font-mm="geo.fontMm" :pad="PAD" :rtl="rtl" part="top" window />
          <div class="flap bottom" :style="{ height: mm(flapH), width: mm(halfW(geo.n)) }">
            <span>{{ sheetT("slider.sheet.glue") }}</span>
          </div>
          <p class="cut-note">✂ {{ sheetT("slider.sheet.cut") }}</p>
        </div>
      </PrintSheet>

      <!-- Window: the strip with the bottom halves -->
      <PrintSheet v-if="isWindow" :geo="frame" :dir="sheetDir" :label="t('slider.pageStripWindow')">
        <div class="piece" :style="{ left: centerX(halfW(geo.places)), top: mm(frame.frameH / 2 - panelH / 2) }">
          <HalfRow
            :chars="plan.strip" :font-mm="geo.fontMm" :pad="PAD" :rtl="rtl" part="bottom"
            :numbers="input.numbers" :height="panelH - 1" :shift="0.5"
          />
        </div>
      </PrintSheet>

      <!-- Overlay: the transparency -->
      <PrintSheet v-else :geo="frame" :dir="sheetDir" :label="t('slider.pageStripOverlay')">
        <div class="piece" :style="{ left: centerX(rowW(geo.places)), top: mm(frame.frameH / 2 - stripH / 2) }">
          <FragmentRow
            v-if="isFragments"
            :places="plan.strip" :font-mm="geo.fontMm" :pitch="geo.pitch"
            :pad="PAD" :vpad="geo.vpad" :rtl="rtl" :numbers="input.numbers"
          />
          <SegmentRow
            v-else
            :display="plan.display" :ink="slider" :count="geo.places" :char-w="geo.charW" :pitch="geo.pitch"
            :pad="PAD" :vpad="geo.vpad" :rtl="rtl" :numbers="input.numbers"
          />
        </div>
      </PrintSheet>

      <!-- Answer key -->
      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('slider.sheet.keyTitle')" :label="t('slider.pageKey')"
      >
        <div class="key" :style="{ top: mm(titleMm + frame.mark + 4) }">
          <p><strong>{{ sheetT("slider.sheet.message") }}</strong> {{ input.message.trim() }}</p>
          <p>{{ sheetT("slider.sheet.position", { n: plan.offset + 1 }) }}</p>
          <p>{{ sheetT("slider.sheet.assembled") }}</p>
          <HalfRow v-if="isWindow" :chars="plan.slots" :font-mm="Math.min(geo.fontMm, 18)" :pad="PAD" :rtl="rtl" />
          <FragmentRow
            v-else-if="isFragments"
            :places="plan.slots.map((sl) => ({ char: sl.char, pieces: [...sl.card, ...sl.slider] }))"
            :font-mm="Math.min(geo.fontMm, 18)" :pitch="Math.min(geo.fontMm, 18)" :pad="PAD" :vpad="3" :rtl="rtl"
          />
          <SegmentRow
            v-else
            :display="plan.display" :ink="assembled" :count="geo.n" :char-w="Math.min(geo.charW, 14)"
            :pitch="Math.min(geo.charW, 14) * 1.6" :pad="PAD" :vpad="4" :rtl="rtl"
          />
        </div>
      </PrintSheet>
    </main>
  </div>
</template>

<style scoped>
.hint {
  margin-top: 4px;
}
.piece,
.sleeve,
.rails,
.key {
  position: absolute;
}
.rails {
  border-top: 0.3pt dashed #999;
  border-bottom: 0.3pt dashed #999;
}
.sleeve {
  display: flex;
  flex-direction: column;
}
.flap {
  border: 0.3pt solid #000;
  border-bottom: 0.5pt dashed #000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 8pt;
  color: #666;
}
.flap.bottom {
  border-bottom: 0.3pt solid #000;
  border-top: 0.5pt dashed #000;
}
.cut-note {
  margin-top: 2mm;
  font-size: 8pt;
  color: #444;
  text-align: center;
}
.key {
  left: 6mm;
  right: 6mm;
  display: flex;
  flex-direction: column;
  gap: 3mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 12pt;
}
</style>
