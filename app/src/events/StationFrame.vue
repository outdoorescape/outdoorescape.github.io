<script setup>
// One station inside a print packet: its tool with only its pages, the
// station number for each page's corner, and a notice (on screen only) when
// the station has nothing to print.
import { onBeforeUnmount, onMounted, provide, ref, shallowReactive } from "vue";
import { t } from "../i18n.js";

const props = defineProps({
  number: { type: [Number, String], required: true }, // 3, or 2א for a warm-up
  component: { type: Object, required: true },
  settingsKey: { type: String, required: true },
  tag: { type: Boolean, default: true },
  role: { type: String, required: true }, // the sheets wanted here: puzzle | key
  places: { type: Array, default: () => [] }, // where each page goes: line k for page k, or one for all
  night: { type: Boolean, default: false }, // an evening station: cards read by torchlight
  warmup: { type: Boolean, default: false }, // a warm-up: its pages say so, for whoever hands them out
});
provide("stationTag", props.tag ? [t("ev.tag", { n: props.number }), props.warmup ? t("ev.tagWarm") : ""].filter(Boolean).join(" · ") : "");
// The station's pages (each PrintSheet signs in here), to number them and
// to give each its place.
provide("stationCards", {
  role: props.role,
  places: props.places,
  night: props.night,
  warmup: props.warmup,
  sheets: shallowReactive([]),
  pageWord: (k, n) => t("ev.tagPage", { k, n }),
});

const root = ref(null);
const empty = ref(false);
// A tool's pages are the page's main part when it is open on its own; in a
// print of many stations none is, so their <main> is not a landmark here.
let landmarks = null;
const unmain = () => root.value?.querySelectorAll("main:not([role])").forEach((m) => m.setAttribute("role", "presentation"));
onMounted(() => {
  unmain();
  landmarks = new MutationObserver(unmain);
  landmarks.observe(root.value, { childList: true, subtree: true });
});
onBeforeUnmount(() => landmarks?.disconnect());

// Tools render their pages a moment after mounting (fonts, measuring), so look a little later.
onMounted(() =>
  setTimeout(() => {
    empty.value = props.role === "puzzle" && !root.value?.querySelector('.sheet[data-role="puzzle"]');
  }, 2500),
);
</script>

<template>
  <div ref="root" :class="['station-frame', `want-${role}`]">
    <p v-if="empty" class="problem">{{ t("ev.stationProblem", { n: number }) }}</p>
    <component :is="component" :settings-key="settingsKey" />
  </div>
</template>

<style scoped>
.problem {
  background: #fdecea;
  border: 1px solid #e8b4ae;
  border-radius: 8px;
  padding: 10px 14px;
  margin: 0 auto;
  max-width: 600px;
  color: #8a2a1f;
}
/* Only the tool's pages: no settings panel. */
.station-frame :deep(.tool) {
  display: block;
  min-height: 0;
}
.station-frame :deep(.panel) {
  display: none;
}
.station-frame :deep(.pages) {
  padding-top: 0;
  padding-bottom: 0;
}
.want-puzzle :deep([data-role="key"]),
.want-key :deep([data-role="puzzle"]) {
  display: none !important;
}
@media print {
  .problem {
    display: none;
  }
}
</style>
