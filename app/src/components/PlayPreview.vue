<script setup>
// "Play it here": a challenge's version for the screen, as the phone game
// shows it (play/gamelink.js screenOf), in a window the size of a phone or of
// a computer's, to play with the mouse or a finger while building it. Made
// from the settings as they are now, with the drawings from the pages beside
// it; what's typed in stays only until it is started again or closed.
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef, toRaw, unref } from "vue";
import { lang, t } from "../i18n.js";
import { withDefaults } from "../tools/toolDefaults.js";
import { screenOf } from "../play/gamelink.js";
import { captureSheets, sheetStyles } from "../events/capture.js";
import { CHALLENGES } from "../challenges.js";
import { WORDS } from "../play/words.js";
import PhoneCard from "../play/PhoneCard.vue";
import WheelView from "../play/WheelView.vue";
import OverlayView from "../play/OverlayView.vue";
import ScytaleView from "../play/ScytaleView.vue";
import CameraView from "../play/CameraView.vue";
import PentominoView from "../play/PentominoView.vue";
import TangramView from "../play/TangramView.vue";
import TagHuntView from "../play/TagHuntView.vue";
import SheetView from "../play/SheetView.vue";
import SliderView from "../play/SliderView.vue";

const props = defineProps({
  type: { type: String, required: true },
  settings: { type: Object, required: true },
});
const emit = defineEmits(["close"]);

const STORE = "outdoorescape.preview";
// A tag hunt here has no tags: its signs are "touched" with buttons.
const huntFound = ref({});
function pretend(k) {
  huntFound.value = { ...huntFound.value, [k]: screen.value.th.dm[k] };
}
// Where the challenge keeps its settings (App.vue, events/StationView.vue).
const settingsKey = inject("toolKey", "");
const screen = shallowRef(null);
const css = ref("");
const busy = ref(true);
const size = ref("phone");
const round = ref(0); // a new round starts it again
const w = computed(() => WORDS[lang.value] || WORDS.en);
const dir = computed(() => (lang.value === "he" ? "rtl" : "ltr"));

function clearStore() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(STORE)) localStorage.removeItem(k);
}

async function build() {
  busy.value = true;
  clearStore();
  // The screen version, as if chosen: what the game would show with it.
  const settings = withDefaults(props.type, { ...JSON.parse(JSON.stringify(toRaw(props.settings))), phone: true }, lang.value);
  // The players' pages, made afresh from the saved settings as the phone
  // game makes them (never the editor's preview, with its marks for the
  // organisers): their drawings for a card, or themselves when there's no card.
  const component = CHALLENGES.find((c) => c.id === props.type)?.component;
  let sheets = [];
  try {
    sheets = component ? await captureSheets(component, unref(settingsKey)) : [];
  } catch {
    sheets = [];
  }
  let raster;
  if (props.type === "overlay") raster = (await import("../print/rasterize.js")).rasterizeText;
  try {
    screen.value = await screenOf({ type: props.type, id: "preview" }, () => settings, { lang: lang.value, sheets, raster });
  } catch {
    screen.value = {};
  }
  if (!Object.keys(screen.value).length && sheets.length) screen.value = { sh: sheets.map(({ figs, ...sheet }) => sheet) };
  if (screen.value.sh || screen.value.pc?.b.some((b) => b.fig)) css.value = await sheetStyles();
  busy.value = false;
}
function again() {
  clearStore();
  huntFound.value = {};
  round.value++;
}
const none = computed(() => !busy.value && !Object.keys(screen.value || {}).length);
// Shown on the screen only because "play it here" chose it: say how to keep it in the game.
const notChosen = computed(() => !busy.value && !props.settings.phone && screen.value && !screen.value.sh && !none.value && props.type !== "camera-grille");

const key = (e) => e.key === "Escape" && emit("close");
// The page behind stays still, so a finger scrolls only the challenge.
let overflow = "";
onMounted(() => {
  overflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  build();
  addEventListener("keydown", key);
});
onBeforeUnmount(() => {
  removeEventListener("keydown", key);
  document.documentElement.style.overflow = overflow;
  clearStore();
});
</script>

<template>
  <div class="preview-back" @click.self="emit('close')">
    <div class="preview" role="dialog" aria-modal="true" :aria-label="t('preview.title')">
      <header>
        <b>{{ t("preview.title") }}</b>
        <div class="sizes" role="group" :aria-label="t('preview.size')">
          <button type="button" :aria-pressed="size === 'phone'" @click="size = 'phone'">📱 {{ t("preview.phone") }}</button>
          <button type="button" :aria-pressed="size === 'computer'" @click="size = 'computer'">💻 {{ t("preview.computer") }}</button>
        </div>
        <button type="button" class="ghost" @click="again" :disabled="busy || none">{{ t("preview.again") }}</button>
        <button type="button" class="close" @click="emit('close')" :aria-label="t('preview.close')">✕</button>
      </header>
      <p class="note" :class="{ about: !screen?.sh }">{{ screen?.sh ? t("preview.pages") : t("preview.note") }}</p>
      <p v-if="notChosen" class="note">{{ t("preview.choose") }}</p>
      <div class="screen" :class="size" :dir="dir" :lang="lang">
        <p v-if="busy" class="msg">{{ t("preview.building") }}</p>
        <p v-else-if="none" class="msg">{{ t("preview.none") }}</p>
        <div v-else :key="round" class="play">
          <CameraView v-if="screen.cm" :cam="screen.cm" :words="w.camera" />
          <WheelView v-if="screen.cw" :wheel="screen.cw" :words="w.wheel" />
          <OverlayView v-if="screen.ov" :overlay="screen.ov" :words="w.overlay" />
          <ScytaleView v-if="screen.sc" :scytale="screen.sc" :words="w.scytale" />
          <SliderView v-if="screen.sl" :slider="screen.sl" :words="w.slider" />
          <PentominoView v-if="screen.pt" :puzzle="screen.pt" :words="w.pentomino" :store="`${STORE}.pento`" />
          <TangramView v-if="screen.tg" :puzzle="screen.tg" :words="w.tangram" :store="`${STORE}.tangram`" />
          <TagHuntView v-if="screen.th" :hunt="screen.th" :found="huntFound" :words="w.hunt" @pretend="pretend" />
          <PhoneCard v-if="screen.pc" :card="screen.pc" :store="`${STORE}.card`" :css="css" />
          <SheetView v-if="screen.sh" :sheets="screen.sh" :css="css" :dir="dir" :words="w.sheets" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-back {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(20, 14, 10, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.preview {
  background: var(--card, #fff);
  color: var(--ink, #222);
  border-radius: 1rem;
  box-shadow: 0 1rem 3rem rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.9rem;
  max-height: calc(100vh - 2rem);
  max-width: calc(100vw - 2rem);
}
header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
header b {
  flex: 1;
  font-size: 1.05rem;
}
.sizes {
  display: flex;
  border: 1px solid #d6cdbf;
  border-radius: 999px;
  overflow: hidden;
}
.sizes button {
  border: 0;
  border-radius: 0;
  background: none;
  padding: 0.35rem 0.75rem;
  cursor: pointer;
}
.sizes button[aria-pressed="true"] {
  background: #2a211b;
  color: #fff;
}
.close {
  border: 0;
  background: none;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 0.2rem 0.5rem;
}
.note {
  margin: 0;
  font-size: 0.85rem;
  color: #6b5f55;
  max-width: 56rem;
}
.screen {
  overflow: auto;
  overscroll-behavior: contain;
  margin: 0 auto;
  background: #faf7f2;
  border: 1px solid #e2d9cc;
  border-radius: 1.2rem;
  padding: 1rem;
  box-sizing: border-box;
  height: min(46rem, calc(100vh - 11rem));
}
.screen.phone {
  width: min(390px, calc(100vw - 4rem));
  border: 10px solid #2a211b;
  border-radius: 2rem;
}
.screen.computer {
  width: min(900px, calc(100vw - 4rem));
}
.play {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}
.msg {
  text-align: center;
  color: #6b5f55;
  margin: 3rem 1rem;
}
/* On a phone the window is the whole screen: the phone itself is the frame,
   so the challenge gets all of its width and height. */
@media (max-width: 640px) {
  .preview-back {
    padding: 0;
  }
  .preview {
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    max-width: none;
    max-height: none;
    border-radius: 0;
    padding: 0.5rem 0.5rem 0;
    gap: 0.4rem;
    box-sizing: border-box;
  }
  .sizes,
  .note.about {
    display: none;
  }
  .note {
    font-size: 0.78rem;
  }
  .screen,
  .screen.phone,
  .screen.computer {
    flex: 1;
    min-height: 0;
    width: auto;
    height: auto;
    margin: 0 -0.5rem;
    border: 0;
    border-top: 1px solid #e2d9cc;
    border-radius: 0;
    padding: 0.75rem;
  }
}
</style>
