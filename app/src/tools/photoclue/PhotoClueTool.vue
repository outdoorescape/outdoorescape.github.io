<script setup>
import { computed } from "vue";
import "./messages.js";
import PrintSheet from "../../components/PrintSheet.vue";
import CropEditor from "./CropEditor.vue";
import PhotoCrop from "./PhotoCrop.vue";
import { useToolSettings } from "../../composables/useToolSettings.js";
import SettingsHistory from "../../components/SettingsHistory.vue";
import { fitPicture, usePicture } from "../../composables/usePicture.js";
import { lang, t, tIn } from "../../i18n.js";
import { mm, PAPER, PT_TO_MM, sheetGeometry, usePageSize } from "../../print/paper.js";
import { cropDpi, normalizeCrop, planCrops } from "./photoclue.js";
import PhotoNotice from "../../components/PhotoNotice.vue";
import PhoneOption from "../../components/PhoneOption.vue";

// In an event, each station keeps its own settings under its own key.
const props = defineProps({ settingsKey: { type: String, default: "" } });

const DEFAULTS = {
  he: { question: "איפה זה?", caption: "מצאו את המקום שבתמונה. שם מחכה לכם הרמז הבא." },
  en: { question: "Where is this?", caption: "Find the place in the picture. Your next clue is waiting there." },
};

const { s, input, flush } = useToolSettings(props.settingsKey || "outdoorescape.photo-clue.v1", () => ({
  ...DEFAULTS[lang.value],
  location: "",
  hints: 2,
  shape: "rect",
  gray: false,
  paper: "A5",
  landscape: false,
  answerKey: true,
  phone: false,
  cropX: 0.4,
  cropY: 0.4,
  cropW: 0.15,
  cropH: 0.15,
}));

usePageSize(() => s.paper, () => s.landscape);

const { image, size: imageSize, notSaved: imageNotSaved, pick: pickImage } = usePicture(
  props.settingsKey ? `${props.settingsKey}.image` : "outdoorescape.photo-clue.image",
);
const hasPhoto = computed(() => !!image.value && !!imageSize.value);
const imgW = computed(() => imageSize.value?.w || 1);
const imgH = computed(() => imageSize.value?.h || 1);

// The crop as edited (live, from `s`) and as printed (from `input`).
const editCrop = computed(() =>
  normalizeCrop({ x: s.cropX, y: s.cropY, w: s.cropW, h: s.cropH }, imgW.value, imgH.value, s.shape),
);
function setCrop(c) {
  const n = normalizeCrop(c, imgW.value, imgH.value, s.shape);
  Object.assign(s, { cropX: n.x, cropY: n.y, cropW: n.w, cropH: n.h });
}
const editHints = computed(
  () =>
    planCrops({ crop: editCrop.value, hints: s.hints, imgW: imgW.value, imgH: imgH.value, shape: s.shape }).crops.slice(1),
);

const plan = computed(() =>
  planCrops({
    crop: { x: input.cropX, y: input.cropY, w: input.cropW, h: input.cropH },
    hints: input.hints,
    imgW: imgW.value,
    imgH: imgH.value,
    shape: input.shape,
  }),
);

// Numeric fields, in percent of the photo.
const pctField = (key) =>
  computed({
    get: () => +(editCrop.value[key] * 100).toFixed(1),
    set: (v) => {
      const n = parseFloat(v);
      if (Number.isFinite(n)) setCrop({ ...editCrop.value, [key]: n / 100 });
    },
  });
const fx = pctField("x");
const fy = pctField("y");
const fw = pctField("w");
const fh = pctField("h");

const frame = computed(() => sheetGeometry(input.paper, input.landscape));
const text = computed(() => `${input.question}${input.caption}${input.location}`);
const rtl = computed(() => (text.value.trim() ? /[\u0590-\u05FF]/.test(text.value) : lang.value === "he"));
const sheetDir = computed(() => (rtl.value ? "rtl" : "ltr"));
const sheetT = (key, params) => tIn(rtl.value ? "he" : "en", key, params);
const titleMm = computed(() => frame.value.titlePt * PT_TO_MM * 1.9);
const textPt = computed(() => frame.value.maxPt);
const lineMm = computed(() => textPt.value * PT_TO_MM * 1.5);

// Each card: the crop as large as fits below the title, above the caption.
const cards = computed(() => {
  const f = frame.value;
  const top = titleMm.value + f.mark + 3;
  const n = plan.value.crops.length;
  return plan.value.crops.map((c, i) => {
    const caption = i === 0 ? input.caption.trim() : sheetT("pc.sheet.hintNote");
    const below = (caption ? 3 * lineMm.value + 3 : 0) + f.mark + 1;
    const availW = f.frameW - 2 * f.mark;
    const availH = f.frameH - top - below;
    const size = fitPicture({ w: c.w * imgW.value, h: c.h * imgH.value }, availW, availH);
    return {
      crop: c,
      caption,
      title: i === 0 ? input.question.trim() : sheetT("pc.sheet.hint", { n: i, of: n - 1 }),
      label: i === 0 ? t("pc.pageDetail") : t("pc.pageHint", { n: i }),
      w: size.w,
      h: size.h,
      left: (f.frameW - size.w) / 2,
      top,
    };
  });
});

// The answer key: the location's name and notes, the whole photo below.
const keyTop = computed(() => titleMm.value + frame.value.mark + 3);
const keyPhoto = computed(() => {
  const f = frame.value;
  const notes = (input.location.trim() ? 2 : 0) * lineMm.value + 2 * lineMm.value + 6;
  return fitPicture(imageSize.value, f.frameW - 2 * f.mark, f.frameH - keyTop.value - notes - f.mark);
});
// Outline width and label size for the key, in the photo's pixels.
const keyPx = computed(() => imgW.value / keyPhoto.value.w);

const problems = computed(() => {
  const list = [];
  if (!image.value) list.push({ level: "error", code: "pc-no-photo" });
  if (!hasPhoto.value) return list;
  list.push(...plan.value.problems);
  const dpi = Math.min(...cards.value.map((c) => cropDpi(c.crop, imgW.value, c.w)));
  if (dpi < 150) list.push({ level: "warning", code: "pc-low-dpi", dpi: Math.round(dpi) });
  if (imageNotSaved.value) list.push({ level: "warning", code: "pc-not-saved" });
  return list;
});
const ok = computed(() => hasPhoto.value && !problems.value.some((p) => p.level === "error"));

function print() {
  flush();
  setTimeout(() => window.print(), 50);
}
</script>

<template>
  <div class="tool">
    <aside class="panel">
      <div>
        <h1>{{ t("pc.title") }}</h1>
        <p class="sub">{{ t("pc.intro") }}</p>
      </div>

      <h2 class="group">{{ t("common.group.content") }}</h2>
      <div>
        <label for="pc-image">{{ t("pc.photo") }}</label>
        <input id="pc-image" type="file" accept="image/*" @change="pickImage" />
        <PhotoNotice />
      </div>

      <div v-if="hasPhoto">
        <CropEditor
          :image="image" :aspect="imgW / imgH" :crop="editCrop" :hints="editHints" :shape="s.shape"
          @update="setCrop"
        />
        <p class="hint">{{ t("pc.cropHint") }}</p>
      </div>

      <div class="row" v-if="hasPhoto">
        <div>
          <label for="pc-x">{{ t("pc.x") }}</label>
          <input id="pc-x" type="number" min="0" max="100" step="0.5" v-model.lazy="fx" />
        </div>
        <div>
          <label for="pc-y">{{ t("pc.y") }}</label>
          <input id="pc-y" type="number" min="0" max="100" step="0.5" v-model.lazy="fy" />
        </div>
        <div>
          <label for="pc-w">{{ t("pc.w") }}</label>
          <input id="pc-w" type="number" min="2" max="100" step="0.5" v-model.lazy="fw" />
        </div>
        <div>
          <label for="pc-h">{{ t("pc.h") }}</label>
          <input id="pc-h" type="number" min="2" max="100" step="0.5" v-model.lazy="fh" :disabled="s.shape === 'circle'" />
        </div>
      </div>

      <h2 class="group">{{ t("common.group.page") }}</h2>
      <div class="row">
        <div>
          <label for="pc-hints">{{ t("pc.hints") }}</label>
          <select id="pc-hints" v-model.number="s.hints">
            <option :value="0">{{ t("pc.hintsNone") }}</option>
            <option v-for="n in 3" :key="n" :value="n">{{ n }}</option>
          </select>
        </div>
        <div>
          <label for="pc-shape">{{ t("pc.shape") }}</label>
          <select id="pc-shape" v-model="s.shape" @change="setCrop(editCrop)">
            <option value="rect">{{ t("pc.shapeRect") }}</option>
            <option value="circle">{{ t("pc.shapeCircle") }}</option>
          </select>
        </div>
        <div>
          <label for="pc-paper">{{ t("pc.paper") }}</label>
          <select id="pc-paper" v-model="s.paper">
            <option v-for="(_, name) in PAPER" :key="name" :value="name">{{ name }}</option>
          </select>
        </div>
      </div>

      <div>
        <label for="pc-question">{{ t("pc.question") }}</label>
        <input id="pc-question" type="text" dir="auto" v-model="s.question" />
      </div>
      <div>
        <label for="pc-caption">{{ t("pc.caption") }}</label>
        <textarea id="pc-caption" class="short" dir="auto" v-model="s.caption" :placeholder="t('pc.optional')" />
      </div>
      <div>
        <label for="pc-location">{{ t("pc.location") }}</label>
        <input id="pc-location" type="text" dir="auto" v-model="s.location" :placeholder="t('pc.locationHint')" />
      </div>

      <div class="checks">
        <label><input type="checkbox" v-model="s.gray" /> {{ t("pc.gray") }}</label>
        <label><input type="checkbox" v-model="s.landscape" /> {{ t("pc.landscape") }}</label>
        <label><input type="checkbox" v-model="s.answerKey" /> {{ t("pc.answerKey") }}</label>
        <PhoneOption :settings="s" />
      </div>

      <div class="buttons">
        <button class="primary" @click="print" :disabled="!ok">{{ t("common.print") }}</button>
        <SettingsHistory />
      </div>

      <div class="status" :class="!ok ? 'err' : problems.length ? 'warn' : 'ok'">
        <p v-if="ok">{{ t("pc.summary", { n: plan.crops.length - 1, w: cards[0].w.toFixed(0), h: cards[0].h.toFixed(0) }) }}</p>
        <p v-for="(p, i) in problems" :key="i">{{ t("problem." + p.code, p) }}</p>
      </div>

      <p class="print-tip">{{ t("pc.printTip") }}</p>
    </aside>

    <main class="pages" v-if="ok">
      <PrintSheet
        v-for="(c, i) in cards" :key="i"
        :geo="frame" :dir="sheetDir" :title="c.title" :label="c.label"
      >
        <div class="place" :style="{ left: mm(c.left), top: mm(c.top) }">
          <PhotoCrop
            :data-fig="i === 0 ? 'photo' : undefined"
            :image="image" :img-w="imgW" :img-h="imgH" :crop="c.crop"
            :width="c.w" :height="c.h" :shape="input.shape" :gray="input.gray"
          />
        </div>
        <p
          v-if="c.caption" class="caption"
          :style="{ top: mm(c.top + c.h + 3), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }"
        >{{ c.caption }}</p>
      </PrintSheet>

      <PrintSheet
        v-if="input.answerKey" role="key"
        :geo="frame" :dir="sheetDir" :title="sheetT('pc.sheet.keyTitle')" :label="t('pc.pageKey')"
      >
        <div class="key" :style="{ top: mm(keyTop), left: mm(frame.mark), right: mm(frame.mark), fontSize: `${textPt}pt` }">
          <p v-if="input.location.trim()" class="where"><strong>{{ sheetT("pc.sheet.location") }}</strong> {{ input.location.trim() }}</p>
          <p>{{ sheetT(plan.crops.length > 1 ? "pc.sheet.keyHowHints" : "pc.sheet.keyHow") }}</p>
          <svg
            class="key-photo" :width="`${keyPhoto.w}mm`" :height="`${keyPhoto.h}mm`"
            :viewBox="`0 0 ${imgW} ${imgH}`" style="direction: ltr"
          >
            <image :href="image" x="0" y="0" :width="imgW" :height="imgH" preserveAspectRatio="none" />
            <g v-for="(c, i) in [...plan.crops].reverse()" :key="i" :class="['mark', { detail: i === plan.crops.length - 1 }]">
              <ellipse
                v-if="input.shape === 'circle'" :stroke-width="keyPx * (i === plan.crops.length - 1 ? 0.8 : 0.5)"
                :cx="(c.x + c.w / 2) * imgW" :cy="(c.y + c.h / 2) * imgH" :rx="(c.w / 2) * imgW" :ry="(c.h / 2) * imgH"
              />
              <rect
                v-else :stroke-width="keyPx * (i === plan.crops.length - 1 ? 0.8 : 0.5)"
                :x="c.x * imgW" :y="c.y * imgH" :width="c.w * imgW" :height="c.h * imgH"
              />
              <text
                :x="c.x * imgW + keyPx * 1.2" :y="c.y * imgH + keyPx * 4.2" :font-size="keyPx * 3.6"
                :stroke-width="keyPx * 0.6"
              >{{ i === plan.crops.length - 1 ? "★" : plan.crops.length - 1 - i }}</text>
            </g>
          </svg>
        </div>
      </PrintSheet>
    </main>
    <main class="pages" v-else>
      <div class="placeholder">
        <p class="big">▣</p>
        <p>{{ t("pc.placeholder") }}</p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.short {
  min-height: 60px !important;
}
.hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
}
.panel input[type="number"] {
  width: 100%;
  min-width: 0;
}
.place,
.caption,
.key {
  position: absolute;
}
.caption {
  margin: 0;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  line-height: 1.5;
}
.key {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2mm;
  font-family: "Heebo", Arial, sans-serif;
}
.key p {
  margin: 0;
  align-self: stretch;
}
.key .where {
  font-size: 1.3em;
}
.key-photo {
  display: block;
  margin-top: 1mm;
}
.mark rect,
.mark ellipse {
  fill: none;
  stroke: #fde047;
}
.mark.detail rect,
.mark.detail ellipse {
  stroke: #e11d48;
}
.mark text {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: bold;
  fill: #fde047;
  stroke: #000;
  paint-order: stroke;
}
.mark.detail text {
  fill: #e11d48;
  stroke: #fff;
}
.placeholder {
  margin-top: 80px;
  max-width: 420px;
  text-align: center;
  color: var(--muted);
  line-height: 1.6;
}
.placeholder .big {
  font-size: 64px;
  line-height: 1;
  margin-bottom: 12px;
}
</style>
