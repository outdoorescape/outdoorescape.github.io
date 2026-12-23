<script setup>
// A small picture of a station's first printed page. The station's tool is
// rendered off screen, one station at a time, its first sheet copied, and
// the tool taken away again. Copies are remembered while the settings stay
// the same. Emits `empty` when the tool has nothing to print.
import { nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef } from "vue";

const props = defineProps({
  component: { type: Object, required: true },
  settingsKey: { type: String, required: true },
  width: { type: Number, default: 74 }, // px on screen
  theme: { type: String, default: "" }, // the game's colour theme
});
const emit = defineEmits(["empty"]);
provide("stationTag", "");
provide("cardTheme", props.theme || null);

const cache = (globalThis.__stationThumbs ||= new Map());
let queue = (globalThis.__stationThumbQueue ||= { last: Promise.resolve() });

const host = ref(null);
const rendering = ref(false);
const html = shallowRef("");
const sheetW = ref(210);
const state = ref("wait"); // wait | done | empty
let gone = false;

const stamp = () => `${props.theme}|${props.settingsKey}|${localStorage.getItem(props.settingsKey) || ""}|${(localStorage.getItem(`${props.settingsKey}.image`) || "").length}|${document.documentElement.lang}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A tool loads on first use, and can be slow to draw its pages (a busy
// computer, the dev server compiling): before saying a station has nothing
// to print, draw it a second time. Only pages found are remembered.
async function render(attempt = 1) {
  if (gone) return;
  const key = stamp();
  const hit = cache.get(key);
  if (hit) return show(hit);
  rendering.value = true;
  await nextTick();
  let sheet = null;
  for (let t = 0; t < 40 && !gone; t++) {
    await sleep(150);
    sheet = host.value?.querySelector('.sheet[data-role="puzzle"]') || null;
    if (sheet) break;
  }
  if (sheet) await sleep(350); // fonts and measuring settle
  sheet = host.value?.querySelector('.sheet[data-role="puzzle"]') || null;
  // A plain copy (a div, not a section) so printing never takes it for a page.
  const copy = sheet && sheet.outerHTML.replace(/^<section/, "<div").replace(/<\/section>$/, "</div>");
  const result = sheet ? { html: copy, w: sheet.getBoundingClientRect().width } : { html: "", w: 0 };
  rendering.value = false;
  if (!sheet && attempt < 2 && !gone) {
    await nextTick();
    return render(attempt + 1);
  }
  // Drawn while hidden, a page measures 0 wide: not worth keeping.
  if (sheet && result.w > 0) cache.set(key, result);
  show(result);
}

function show(result) {
  html.value = result.html;
  sheetW.value = result.w || 794; // unmeasured: an A4 page's width in px
  state.value = result.html ? "done" : "empty";
  emit("empty", !result.html);
}

onMounted(() => {
  queue.last = queue.last.then(() => render(), () => render());
});
onBeforeUnmount(() => (gone = true));
</script>

<template>
  <div class="thumb" :class="state" :style="{ width: `${width}px`, height: `${width * 1.414}px` }">
    <div v-if="state === 'done'" class="holder" :style="{ transform: `scale(${width / sheetW})` }" v-html="html" />
    <span v-else-if="state === 'empty'" class="mark">!</span>
    <span v-else class="mark wait">…</span>
    <div v-if="rendering" ref="host" class="offscreen no-impose" aria-hidden="true">
      <component :is="component" :settings-key="settingsKey" />
    </div>
  </div>
</template>

<style scoped>
.thumb {
  position: relative;
  flex: none;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 4px;
  display: grid;
  place-items: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}
.thumb.empty {
  background: #fdecea;
  border-color: #e8b4ae;
}
.holder {
  position: absolute;
  left: 0;
  top: 0;
  direction: ltr;
  transform-origin: 0 0;
  pointer-events: none;
}
.holder :deep(.sheet) {
  margin: 0 !important;
  box-shadow: none !important;
}
.mark {
  font-weight: 800;
  color: var(--err);
}
.mark.wait {
  color: var(--muted);
}
.offscreen {
  position: fixed;
  left: -12000px;
  top: 0;
  width: 1400px;
  visibility: hidden;
  pointer-events: none;
}
.offscreen :deep(.panel) {
  display: none;
}
.offscreen :deep(.tool) {
  display: block;
}
</style>
