<script setup>
// Over a tool's pages: a reminder that this is what prints, and a zoom
// (smaller, larger, or the pages' width fitted to the window). The zoom is
// for the screen only and is kept between visits. On a phone or a narrow
// window the bar hides and the pages always fit the width.
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Eye, Maximize2, Minus, Plus } from "lucide-vue-next";
import { t } from "../i18n.js";

const KEY = "outdoorescape.pageZoom";
const STEPS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
const saved = Number(localStorage.getItem(KEY));
const zoom = ref(STEPS.includes(saved) ? saved : 1);
const fitted = ref(false);

const narrow = window.matchMedia("(max-width: 1100px)");
const apply = () => {
  if (!narrow.matches) document.documentElement.style.setProperty("--page-zoom", String(zoom.value));
};
watch(zoom, (z) => {
  apply();
  localStorage.setItem(KEY, String(z));
});
// Narrow screens: the widest page fitted to the width, as the pages change.
function fitNarrow() {
  if (!narrow.matches) return apply();
  const pages = document.querySelector(".tool > .pages");
  const sheets = pages ? [...pages.querySelectorAll(".sheet")] : [];
  if (!sheets.length) return;
  // The room comes from the column around the pages, which the zoom doesn't
  // change: measured on the zoomed pages, each fit would change the next
  // measure and the zoom would flip back and forth (the pages flickered).
  const widest = Math.max(...sheets.map((s) => s.offsetWidth));
  const room = pages.parentElement.clientWidth - 20;
  const next = Math.min(1, room / widest).toFixed(3);
  const root = document.documentElement.style;
  if (root.getPropertyValue("--page-zoom") !== next) root.setProperty("--page-zoom", next);
}
let ro;
let timer;
onMounted(() => {
  apply();
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(fitNarrow, 120);
  };
  ro = new ResizeObserver(later);
  ro.observe(document.body);
  narrow.addEventListener("change", later);
  later();
});
onBeforeUnmount(() => {
  ro?.disconnect();
  clearTimeout(timer);
  document.documentElement.style.removeProperty("--page-zoom");
});

function step(dir) {
  fitted.value = false;
  const i = STEPS.findIndex((s) => s >= zoom.value - 1e-9);
  const at = i < 0 ? STEPS.length - 1 : i;
  zoom.value = STEPS[Math.max(0, Math.min(STEPS.length - 1, at + dir))];
}
// The widest page across the pages' column, no larger than its real size.
function fit() {
  const pages = document.querySelector(".tool > .pages");
  const sheets = pages ? [...pages.querySelectorAll(".sheet")] : [];
  if (!sheets.length) return;
  const z = zoom.value;
  const widest = Math.max(...sheets.map((s) => s.getBoundingClientRect().width / z));
  const room = pages.clientWidth - 48;
  const best = Math.min(1, room / widest);
  zoom.value = [...STEPS].reverse().find((s) => s <= best + 1e-9) || STEPS[0];
  fitted.value = true;
}
</script>

<template>
  <div class="pages-bar" role="toolbar" :aria-label="t('pages.bar')">
    <span class="what"><Eye :size="15" aria-hidden="true" />{{ t("pages.what") }}</span>
    <span class="zoom">
      <button class="ghost small icon-only" :disabled="zoom <= STEPS[0]" :aria-label="t('pages.smaller')" :title="t('pages.smaller')" @click="step(-1)"><Minus :size="15" /></button>
      <span class="pct" aria-live="polite">{{ Math.round(zoom * 100) }}%</span>
      <button class="ghost small icon-only" :disabled="zoom >= STEPS.at(-1)" :aria-label="t('pages.larger')" :title="t('pages.larger')" @click="step(1)"><Plus :size="15" /></button>
      <button class="ghost small" :class="{ on: fitted }" :title="t('pages.fitHint')" @click="fit"><Maximize2 :size="14" />{{ t("pages.fit") }}</button>
    </span>
  </div>
</template>

<style scoped>
.pages-bar {
  position: fixed;
  top: 64px;
  inset-inline-end: 20px;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 4px 4px 12px;
  padding-inline: 12px 4px;
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--bg-card) 92%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  font-size: var(--fs-sm);
}
.what {
  display: inline-flex;
  align-items: center;
  color: var(--muted);
  font-weight: 600;
}
.zoom {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.zoom button {
  border-color: transparent;
  border-radius: var(--r-pill);
}
.zoom button.on {
  background: var(--tint);
}
.pct {
  min-width: 3.2em;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
@media (max-width: 1100px) {
  .pages-bar {
    display: none;
  }
}
@media print {
  .pages-bar {
    display: none;
  }
}
</style>
