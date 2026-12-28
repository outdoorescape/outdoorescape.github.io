<script setup>
// A grille over a real printed page (pagegrille.js): photograph the page,
// mark the corners of its text block and give its real size; the photo is
// straightened and read letter by letter, the message's letters are picked
// in reading order, and a card with windows over them prints at true size.
import { computed, nextTick, ref } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import PhotoNotice from "../../components/PhotoNotice.vue";
import SettingsHistory from "../../components/SettingsHistory.vue";
import PlayHere from "../../components/PlayHere.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import { lang, sheetLang, t, tIn } from "../../i18n.js";
import { mm, sheetGeometry, usePageSize } from "../../print/paper.js";
import { shrinkPhoto } from "../../account/photos.js";
import { BELOW, isRtl, paperFor, pickLetters, readingOrder, readScale, warp, windowOf } from "./pagegrille.js";
import { readSymbols } from "./read.js";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.pagegrille.v1", () => ({
  title: "",
  secret: ({ he: "מתחת לספסל", es: "BAJO EL BANCO" })[lang.value] ?? "UNDER THE BENCH",
  source: "",
  instructions: "",
  widthMm: "",
  heightMm: "",
  symbols: [],
  skip: [],
  windowStyle: "dashed",
  pad: 0.5,
  spread: true,
  seed: 1,
  finals: true,
  caseFold: true,
  answerKey: true,
}));

// The straightened page, kept like other challenges' pictures (`${key}.image`).
const imageKey = props.settingsKey ? `${props.settingsKey}.image` : "outdoorescape.pagegrille.image";
const image = ref(localStorage.getItem(imageKey) || "");
const notSaved = ref(false);

// --- The photo and its corners (not kept: only the straightened page is) ---
const photo = ref("");
const photoSize = ref(null);
const corners = ref([]);
const busy = ref(""); // "" | "straighten" | "read"
const progress = ref(0);
const failed = ref(false);

async function pickPhoto(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  let src;
  try {
    src = await shrinkPhoto(file, 3000);
  } catch {
    return;
  }
  const img = new Image();
  img.onload = () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    photoSize.value = { w, h };
    const ix = w * 0.12;
    const iy = h * 0.12;
    corners.value = [{ x: ix, y: iy }, { x: w - ix, y: iy }, { x: w - ix, y: h - iy }, { x: ix, y: h - iy }];
    photo.value = src;
    failed.value = false;
  };
  img.src = src;
}

// Dragging a corner, in the photo's own pixels.
const svgEl = ref(null);
let dragging = -1;
function toPhoto(e) {
  const pt = svgEl.value.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const p = pt.matrixTransform(svgEl.value.getScreenCTM().inverse());
  return { x: Math.max(0, Math.min(photoSize.value.w, p.x)), y: Math.max(0, Math.min(photoSize.value.h, p.y)) };
}
function grab(i, e) {
  dragging = i;
  e.target.setPointerCapture?.(e.pointerId);
}
function move(e) {
  if (dragging < 0) return;
  corners.value[dragging] = toPhoto(e);
}
const drop = () => (dragging = -1);
const handleR = computed(() => (photoSize.value ? Math.max(photoSize.value.w, photoSize.value.h) / 70 : 10));
const outline = computed(() => corners.value.map((p) => `${p.x},${p.y}`).join(" "));

const widthMm = computed(() => parseFloat(input.widthMm) || 0);
const heightMm = computed(() => parseFloat(input.heightMm) || 0);
const canRead = computed(() => photo.value && widthMm.value > 0 && heightMm.value > 0 && !busy.value);

async function straightenAndRead() {
  if (!canRead.value) return;
  failed.value = false;
  busy.value = "straighten";
  progress.value = 0;
  await nextTick();
  await new Promise((r) => setTimeout(r, 30)); // let the message show before the work
  try {
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = photo.value;
    });
    const src = document.createElement("canvas");
    src.width = img.naturalWidth;
    src.height = img.naturalHeight;
    const sctx = src.getContext("2d");
    sctx.drawImage(img, 0, 0);
    const pxPerMm = readScale(widthMm.value, heightMm.value);
    const w = Math.round(widthMm.value * pxPerMm);
    const h = Math.round(heightMm.value * pxPerMm);
    const pixels = warp(sctx.getImageData(0, 0, src.width, src.height), corners.value, w, h);
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    out.getContext("2d").putImageData(new ImageData(pixels, w, h), 0, 0);
    busy.value = "read";
    const symbols = await readSymbols(out, pxPerMm, (p) => (progress.value = p), rtl.value ? "he" : sheetLang(input.secret, lang.value));
    s.symbols = symbols;
    s.skip = [];
    saveImage(out);
    photo.value = "";
  } catch {
    failed.value = true;
  } finally {
    busy.value = "";
  }
}

// The straightened page kept smaller (for the answer page and the check).
function saveImage(canvas) {
  const k = Math.min(1, 1600 / Math.max(canvas.width, canvas.height));
  const small = document.createElement("canvas");
  small.width = Math.round(canvas.width * k);
  small.height = Math.round(canvas.height * k);
  small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height);
  image.value = small.toDataURL("image/jpeg", 0.85);
  try {
    localStorage.setItem(imageKey, image.value);
    notSaved.value = false;
  } catch {
    localStorage.removeItem(imageKey);
    notSaved.value = true;
  }
}

// --- The windows -----------------------------------------------------------
const rtl = computed(() => (input.secret.trim() ? isRtl(input.secret) : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : sheetLang(input.secret, lang.value), key, params);
const ordered = computed(() => readingOrder(input.symbols || [], { rtl: rtl.value }));
const picked = computed(() =>
  pickLetters(ordered.value, input.secret, {
    finals: input.finals,
    caseFold: input.caseFold,
    spread: input.spread,
    seed: Math.max(1, parseInt(input.seed, 10) || 1),
    skip: input.skip || [],
  }),
);
const pad = computed(() => Math.max(0, Math.min(3, parseFloat(input.pad) || 0)));
const windows = computed(() => picked.value.picks.map((sym) => ({ id: sym.id, ...windowOf(sym, pad.value) })));

const titleSpace = computed(() => (input.title.trim() ? 12 : 0));
const geo = computed(() => paperFor(widthMm.value, heightMm.value, BELOW + titleSpace.value));
const region = computed(() => (geo.value ? { x: (geo.value.frameW - widthMm.value) / 2, y: titleSpace.value + 1 } : null));
usePageSize(() => geo.value?.paper || "A4", () => !!geo.value?.landscape);

const ready = computed(() => (input.symbols || []).length > 0);
const problems = computed(() => {
  const out = [];
  if (!(widthMm.value > 0 && heightMm.value > 0)) out.push(t("pg.noSize"));
  else if (!geo.value) out.push(t("pg.tooBig"));
  if (ready.value && picked.value.missing.length) out.push(t("pg.missing", { list: [...new Set(picked.value.missing.map((m) => m.ch))].join(" ") }));
  return out;
});
const summary = computed(() =>
  ready.value && geo.value ? t("pg.summary", { n: windows.value.length, letters: ordered.value.length, paper: `${geo.value.paper}${geo.value.landscape ? " ↔" : ""}` }) : "",
);

// The answer page: the straightened page, as large as fits, with the windows.
const keyGeo = sheetGeometry("A4");
const keyBox = computed(() => {
  const maxW = keyGeo.frameW - 2 * keyGeo.mark;
  const maxH = keyGeo.frameH - 2 * keyGeo.mark - 34;
  const k = Math.min(maxW / (widthMm.value || 1), maxH / (heightMm.value || 1));
  return { k, w: widthMm.value * k, h: heightMm.value * k, x: (keyGeo.frameW - widthMm.value * k) / 2, y: 14 };
});
function skipWindow(id) {
  s.skip = [...(s.skip || []), id];
}

function reshuffle() {
  s.seed = (parseInt(s.seed, 10) || 1) + 1;
}
function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("pg.title") }}</h1>
        <p class="sub">{{ t("pg.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="pg-secret">{{ t("pg.secret") }} <span class="hint">{{ t("pg.secretHint") }}</span></label>
        <input id="pg-secret" type="text" v-model="s.secret" dir="auto" />
      </div>
      <div>
        <label for="pg-source">{{ t("pg.source") }} <span class="hint">{{ t("pg.sourceHint") }}</span></label>
        <input id="pg-source" type="text" v-model="s.source" dir="auto" />
      </div>
      <div>
        <label for="pg-title">{{ t("pg.cardTitle") }} <span class="hint">{{ t("pg.optional") }}</span></label>
        <input id="pg-title" type="text" v-model="s.title" dir="auto" />
      </div>

      <div>
        <label for="pg-photo">{{ t("pg.photo") }}</label>
        <input id="pg-photo" type="file" accept="image/*" @change="pickPhoto" :disabled="!!busy" />
        <PhotoNotice />
        <p class="hint">{{ t("pg.photoHint") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="pg-style">{{ t("pg.windowStyle") }}</label>
          <select id="pg-style" v-model="s.windowStyle">
            <option value="dashed">{{ t("pg.windowsDashed") }}</option>
            <option value="solid">{{ t("pg.windowsSolid") }}</option>
          </select>
        </div>
        <div>
          <label for="pg-pad">{{ t("pg.pad") }}</label>
          <input id="pg-pad" type="number" min="0" max="3" step="0.1" v-model="s.pad" />
        </div>
      </div>
      <div>
        <label for="pg-how">{{ t("pg.instructions") }} <span class="hint">{{ t("pg.instructionsHint") }}</span></label>
        <textarea id="pg-how" v-model="s.instructions" dir="auto" class="short" />
      </div>
      <div class="checks">
        <label><input type="checkbox" v-model="s.spread" /> {{ t("pg.spread") }}</label>
        <label><input type="checkbox" v-model="s.finals" /> {{ t("pg.finals") }}</label>
        <label><input type="checkbox" v-model="s.caseFold" /> {{ t("pg.caseFold") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("pg.answerKey") }}</label>
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ready || problems.length > 0">{{ t("pg.print") }}</button>
        <button @click="reshuffle" :disabled="!ready">{{ t("pg.other") }}</button>
        <SettingsHistory />
        <PlayHere :settings="s" />
      </div>

      <div class="status" :class="problems.length ? 'err' : ready ? 'ok' : ''">
        <p v-if="summary">{{ summary }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ p }}</p>
        <p v-if="ready">{{ t("pg.skipHint") }}</p>
        <p v-if="(input.skip || []).length">
          {{ t("pg.skipped", { n: input.skip.length }) }}
          <button class="link" @click="s.skip = []">{{ t("pg.unskip") }}</button>
        </p>
        <p v-if="notSaved">{{ t("pg.notSaved") }}</p>
      </div>
      <p class="print-tip">{{ t("pg.printTip") }}</p>
    </aside>

    <main class="pages">
      <!-- Marking the text block on the photo, then reading it. -->
      <section v-if="photo" class="corners no-print">
        <h2>{{ t("pg.cornersTitle") }}</h2>
        <p class="hint">{{ t("pg.cornersHow") }}</p>
        <svg
          ref="svgEl"
          class="photo"
          :viewBox="`0 0 ${photoSize.w} ${photoSize.h}`"
          @pointermove="move"
          @pointerup="drop"
          @pointercancel="drop"
        >
          <image :href="photo" x="0" y="0" :width="photoSize.w" :height="photoSize.h" />
          <polygon :points="outline" class="quad" :style="{ strokeWidth: handleR / 4 }" />
          <circle
            v-for="(p, i) in corners"
            :key="i"
            :cx="p.x"
            :cy="p.y"
            :r="handleR"
            class="handle"
            :style="{ strokeWidth: handleR / 4 }"
            @pointerdown.prevent="grab(i, $event)"
          />
        </svg>
        <h2>{{ t("pg.sizeTitle") }}</h2>
        <p class="hint">{{ t("pg.sizeHow") }}</p>
        <div class="size">
          <label>{{ t("pg.width") }} <input type="number" min="10" max="400" step="0.5" v-model="s.widthMm" /></label>
          <label>{{ t("pg.height") }} <input type="number" min="10" max="400" step="0.5" v-model="s.heightMm" /></label>
        </div>
        <button class="primary" :disabled="!canRead" @click="straightenAndRead">
          {{ busy === "straighten" ? t("pg.straightening") : busy === "read" ? t("pg.reading", { pct: Math.round(progress * 100) }) : t("pg.read") }}
        </button>
        <p v-if="failed" class="err">{{ t("pg.readFailed") }}</p>
      </section>

      <template v-if="ready && geo && !photo">
        <PrintSheet :geo="geo" :title="input.title.trim()" :dir="sheetDir" :label="t('pg.pageCard')">
          <div class="region" :style="{ left: mm(region.x), top: mm(region.y), width: mm(widthMm), height: mm(heightMm) }">
            <div
              v-for="win in windows"
              :key="win.id"
              class="win"
              :class="input.windowStyle"
              :style="{ left: mm(win.x), top: mm(win.y), width: mm(win.w), height: mm(win.h) }"
            />
          </div>
          <div class="below" :style="{ left: mm(region.x), top: mm(region.y + heightMm + 2), width: mm(widthMm) }">
            <p class="how" :style="{ fontSize: `${Math.min(9, geo.maxPt * 0.8)}pt` }">{{ input.instructions.trim() || sheetT("pg.sheet.how", { source: input.source.trim() }) }}</p>
            <div class="ruler" dir="ltr">
              <span class="bar" :style="{ width: mm(50) }" />
              <span class="cm">{{ sheetT("pg.sheet.ruler") }}</span>
            </div>
          </div>
        </PrintSheet>

        <PrintSheet v-if="input.answerKey" role="key" :geo="keyGeo" :dir="sheetDir" :title="sheetT('pg.sheet.keyTitle')" :label="t('pg.pageKey')">
          <div class="key-page" :style="{ left: mm(keyBox.x), top: mm(keyBox.y), width: mm(keyBox.w), height: mm(keyBox.h) }">
            <img v-if="image" :src="image" alt="" />
            <button
              v-for="(win, i) in windows"
              :key="win.id"
              type="button"
              class="key-win"
              :style="{ left: mm(win.x * keyBox.k), top: mm(win.y * keyBox.k), width: mm(win.w * keyBox.k), height: mm(win.h * keyBox.k) }"
              :title="t('pg.skipHint')"
              @click="skipWindow(win.id)"
            >
              <span class="n">{{ i + 1 }}</span>
            </button>
          </div>
          <div class="key-text" :style="{ left: mm(keyGeo.mark), right: mm(keyGeo.mark), top: mm(keyBox.y + keyBox.h + 4) }">
            <p><strong>{{ sheetT("pg.sheet.message") }}</strong> {{ input.secret.trim() }}</p>
            <p v-if="input.source.trim()"><strong>{{ sheetT("pg.sheet.where") }}</strong> {{ input.source.trim() }}</p>
          </div>
        </PrintSheet>
      </template>
    </main>
  </div>
</template>

<style scoped>
.corners {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(100%, 760px);
  margin: 0 auto 24px;
}
.corners h2 {
  margin: 8px 0 0;
  font-size: 16px;
}
.photo {
  width: 100%;
  max-height: 75vh;
  touch-action: none;
  background: #ddd;
  border-radius: 8px;
}
.quad {
  fill: rgba(255, 200, 0, 0.12);
  stroke: #e05a00;
}
.handle {
  fill: rgba(255, 255, 255, 0.85);
  stroke: #e05a00;
  cursor: grab;
}
.size {
  display: flex;
  gap: 16px;
}
.size input {
  width: 7em;
}
.err {
  color: var(--danger, #b00020);
}
.region {
  position: absolute;
  border: 0.3mm solid #000;
  box-sizing: border-box;
}
/* The frame's line lies along the block's edge: windows are placed from its outer corner. */
.win {
  position: absolute;
  box-sizing: border-box;
  margin: -0.3mm 0 0 -0.3mm;
}
.win.dashed {
  border: 0.3mm dashed #000;
}
.win.solid {
  background: #9a9a9a;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.below {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 1.5mm;
  font-family: "Heebo", Arial, sans-serif;
}
.how {
  margin: 0;
  line-height: 1.3;
}
.ruler {
  display: flex;
  align-items: center;
  gap: 2mm;
  font-size: 7pt;
}
.ruler .bar {
  height: 1.6mm;
  border: 0.25mm solid #000;
  border-top: none;
  box-sizing: border-box;
}
.key-page {
  position: absolute;
  border: 0.3mm solid #000;
}
.key-page img {
  display: block;
  width: 100%;
  height: 100%;
}
.key-win {
  position: absolute;
  padding: 0;
  margin: 0;
  border: 0.5mm solid #d00;
  background: rgba(255, 0, 0, 0.08);
  cursor: pointer;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.key-win .n {
  position: absolute;
  top: -3.2mm;
  inset-inline-start: 0;
  font: 700 6pt "Heebo", Arial, sans-serif;
  color: #d00;
  background: #fff;
  padding: 0 0.4mm;
}
.key-text {
  position: absolute;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 11pt;
}
.key-text p {
  margin: 0 0 1.5mm;
}
button.link {
  background: none;
  border: none;
  padding: 0;
  color: inherit;
  text-decoration: underline;
  cursor: pointer;
}
@media print {
  .no-print {
    display: none;
  }
  .key-win {
    cursor: default;
  }
}
</style>
