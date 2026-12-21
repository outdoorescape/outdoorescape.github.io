<script setup>
// Above an event's print, on screen only: every paper that will come out of
// the printer, in order, small, each with what is on it (the game day's
// sheet, box labels, a station's cards or its answers) and whether small
// cards share it to be cut apart. A click on a paper goes to its pages.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { ChevronDown, Printer, Scissors } from "lucide-vue-next";
import { lang, t } from "../i18n.js";
import { imposeOn, inPreview, papersOf, printedSheets } from "../print/impose.js";
import "./flowMessages.js";

const MM = 96 / 25.4;
const H = 150; // px, a paper's height in the overview

const papers = ref([]);
const sheets = ref([]);
const open = ref(true);
const holders = ref([]);

// What a sheet is part of, from the print's blocks (data-pack on each).
function partOf(sheet) {
  const pack = sheet.closest("[data-pack]")?.dataset.pack || "";
  const m = /^([pk])(\d+)$/.exec(pack);
  if (m) return t(m[1] === "p" ? "pack.part.station" : "pack.part.answer", { n: +m[2] });
  return pack ? t(`pack.part.${pack}`) : "";
}

function survey() {
  const list = printedSheets();
  sheets.value = list;
  papers.value = papersOf(list).map((p) => ({
    ...p,
    parts: [...new Set(p.sheets.map((i) => partOf(list[i])).filter(Boolean))],
    answers: p.sheets.some((i) => list[i].dataset.role === "key"),
  }));
}

let timer = null;
const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(survey, 400);
};
let observer = null;
onMounted(() => {
  observer = new MutationObserver((records) => {
    if (!records.every((r) => inPreview(r.target))) schedule();
  });
  observer.observe(document.getElementById("app"), {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["style", "class", "d", "points", "transform"],
  });
  schedule();
});
onBeforeUnmount(() => {
  observer?.disconnect();
  clearTimeout(timer);
});
watch(imposeOn, schedule);

const k = (p) => H / (p.h * MM);
const frame = (p) => ({ width: `${p.w * MM * k(p)}px`, height: `${H}px` });

watch(
  [papers, open],
  async () => {
    if (!open.value) return;
    await nextTick();
    holders.value.forEach((holder, i) => {
      const p = papers.value[i];
      if (!holder || !p) return;
      const el = p.build();
      Object.assign(el.style, { position: "absolute", left: "0", top: "0", margin: "0", transformOrigin: "0 0", transform: `scale(${k(p)})` });
      holder.replaceChildren(el);
    });
  },
  { flush: "post" },
);

const go = (p) => sheets.value[p.sheets[0]]?.scrollIntoView({ behavior: "smooth", block: "start" });
const count = (pred) => papers.value.filter(pred).length;
</script>

<template>
  <section v-if="papers.length" class="pack-preview no-impose" :dir="lang === 'he' ? 'rtl' : 'ltr'" :aria-label="t('pack.title')">
    <div class="head">
      <button class="ghost toggle" :aria-expanded="open" @click="open = !open">
        <ChevronDown :size="18" :class="{ shut: !open }" />
        <strong>{{ t("pack.title") }}</strong>
      </button>
      <span class="sum">
        {{ t("pack.papers", { n: papers.length }) }}
        <template v-if="count((p) => p.n > 1)"> · <Scissors :size="14" /> {{ t("pack.cut", { n: count((p) => p.n > 1) }) }}</template>
        <template v-if="count((p) => p.answers)"> · {{ t("pack.answers", { n: count((p) => p.answers) }) }}</template>
      </span>
      <slot />
    </div>
    <ol v-if="open" class="grid">
      <li v-for="(p, i) in papers" :key="p.key">
        <button class="paper-btn" :title="t('pack.goto')" @click="go(p)">
          <span :ref="(el) => (holders[i] = el)" inert class="paper" :class="{ key: p.answers }" :style="frame(p)" />
        </button>
        <span class="cap">
          <b>{{ i + 1 }}</b>
          {{ p.parts.join(" · ") }}
          <span v-if="p.n > 1" class="cut"><Scissors :size="12" /> {{ t("pack.cardsOn", { n: p.n }) }}</span>
        </span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.pack-preview {
  max-width: 1200px;
  margin: var(--sp-5) auto 0;
  padding: var(--sp-4) var(--sp-5);
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-card);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-4);
}
.toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: var(--fs-lg);
}
.toggle .lucide {
  margin: 0;
  transition: transform var(--t) var(--ease);
}
.toggle .shut {
  transform: rotate(-90deg);
}
[dir="rtl"] .toggle .shut {
  transform: rotate(90deg);
}
.sum {
  flex: 1;
  color: var(--muted);
  font-size: var(--fs-sm);
}
.sum .lucide {
  vertical-align: -2px;
  margin: 0;
}
.grid {
  list-style: none;
  margin: var(--sp-4) 0 0;
  padding: var(--sp-4);
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-5) var(--sp-4);
  background: var(--tint);
  border-radius: var(--r-lg);
  max-height: 520px;
  overflow-y: auto;
}
.grid li {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 180px;
}
.paper-btn {
  padding: 0;
  border: 0;
  background: none;
  border-radius: 3px;
}
.paper-btn:hover:not(:disabled) {
  background: none;
}
.paper {
  display: block;
  direction: ltr;
  position: relative;
  overflow: hidden;
  background: #fff;
  border-radius: 2px;
  box-shadow: 0 3px 10px -2px rgb(0 0 0 / 0.3);
  transition:
    transform var(--t) var(--ease),
    box-shadow var(--t) var(--ease);
}
.paper.key {
  outline: 2px dashed color-mix(in srgb, var(--accent-secondary) 60%, transparent);
  outline-offset: 3px;
}
.paper-btn:hover .paper {
  transform: translateY(-3px);
  box-shadow: var(--shadow-pop);
}
.cap {
  font-size: var(--fs-xs);
  color: var(--rock);
  text-align: center;
  line-height: 1.35;
}
.cap b {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  margin-inline-end: 4px;
  border-radius: 10px;
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  font-size: 11px;
}
.cut {
  display: block;
  color: var(--accent-primary);
  font-weight: 600;
}
.cut .lucide {
  vertical-align: -2px;
  margin-inline-end: 2px;
}
@media print {
  .pack-preview {
    display: none !important;
  }
}
</style>
