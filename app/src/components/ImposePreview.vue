<script setup>
// On screen, while A5/A6 sheets will be gathered onto A4 paper: a card with
// small pictures of the real A4 pages (copies of the sheets, cut lines
// included) and a full view of every paper in print order.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { lang, t } from "../i18n.js";
import { imposeOn, inPreview, papersOf, printedSheets } from "../print/impose.js";
import { brandOn } from "../print/brand.js";
import { desertCards } from "../print/cardStyle.js";

const MM = 96 / 25.4; // CSS px per mm
const THUMB_H = 100; // px, height of a page picture in the card

const papers = ref([]); // [{ key, imposed, w, h, build: () => element }]
const sheetCount = ref(0);
const open = ref(false);
// Folded to a pill on a phone, where the card would cover the pages: read
// once mounted (while the page loads the width may not be the phone's yet)
// and again when the width changes.
const folded = ref(false);
const phone = typeof matchMedia === "undefined" ? null : matchMedia("(max-width: 700px)");
const onPhone = () => (folded.value = !!phone?.matches);

let observer = null;
let timer = null;

function survey() {
  const sheets = printedSheets();
  sheetCount.value = sheets.length;
  papers.value = papersOf(sheets, true);
}

const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(survey, 350);
};

function watchDocument(on) {
  observer?.disconnect();
  observer = null;
  if (!on) {
    papers.value = [];
    return;
  }
  observer = new MutationObserver((records) => {
    // Our own copies change nothing that prints.
    if (records.every((r) => inPreview(r.target))) return;
    schedule();
  });
  observer.observe(document.getElementById("app"), {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["style", "class", "d", "points", "transform"],
  });
  schedule();
}

onMounted(() => {
  onPhone();
  phone?.addEventListener("change", onPhone);
  watch(imposeOn, watchDocument, { immediate: true });
});
onBeforeUnmount(() => {
  phone?.removeEventListener("change", onPhone);
  observer?.disconnect();
  clearTimeout(timer);
});

const imposed = computed(() => papers.value.filter((p) => p.imposed));
const saved = computed(() => sheetCount.value - papers.value.length);

// A page element scaled into a box of the given height.
function scaleFor(paper, height) {
  return height / (paper.h * MM);
}
function frameStyle(paper, height) {
  const k = scaleFor(paper, height);
  return { width: `${paper.w * MM * k}px`, height: `${height}px` };
}

// Mount built pages into their placeholders (plain DOM: they are copies).
const thumbs = ref([]);
const bigs = ref([]);
function fill(holders, list, height) {
  holders.forEach((holder, i) => {
    const paper = list[i];
    if (!holder || !paper) return;
    holder.replaceChildren();
    const el = paper.build();
    el.style.transform = `scale(${scaleFor(paper, height)})`;
    el.style.transformOrigin = "0 0";
    Object.assign(el.style, { position: "absolute", left: "0", top: "0", margin: "0" });
    holder.append(el);
  });
}
const bigH = ref(560);
watch(
  [papers, folded],
  async () => {
    await nextTick();
    fill(thumbs.value, imposed.value.slice(0, 2), THUMB_H);
  },
  { flush: "post" },
);
watch(
  [papers, open],
  async () => {
    if (!open.value) return;
    bigH.value = Math.max(300, Math.min(window.innerHeight - 190, (window.innerWidth - 140) / 2 / 1.42, 760));
    await nextTick();
    fill(bigs.value, papers.value, bigH.value);
  },
  { flush: "post" },
);

const onKey = (e) => {
  if (e.key === "Escape") open.value = false;
};
watch(open, (o) => (o ? addEventListener("keydown", onKey) : removeEventListener("keydown", onKey)));
const printNow = () => {
  open.value = false;
  nextTick(() => window.print());
};
</script>

<template>
  <div v-if="imposed.length" class="impose-preview" :dir="lang === 'he' ? 'rtl' : 'ltr'">
    <button v-if="folded" class="pill" @click="folded = false">
      ✂ {{ t("impose.pill", { pages: papers.length }) }}
    </button>
    <div v-else class="card">
      <div class="head">
        <strong>{{ t("impose.title") }}</strong>
        <button class="x" :title="t('impose.fold')" @click="folded = true">–</button>
      </div>
      <p class="sum">
        {{ t("impose.summary", { sheets: sheetCount, pages: papers.length }) }}
        <span v-if="saved > 0" class="save">{{ t("impose.saved", { n: saved }) }}</span>
      </p>
      <div class="thumbs" @click="open = true">
        <div
          v-for="(p, i) in imposed.slice(0, 2)"
          :key="p.key"
          :ref="(el) => (thumbs[i] = el)"
          class="paper"
          :style="frameStyle(p, THUMB_H)"
        />
        <span v-if="imposed.length > 2" class="more">+{{ imposed.length - 2 }}</span>
      </div>
      <div class="actions">
        <button @click="open = true">{{ t("impose.view") }}</button>
        <button class="primary" @click="printNow">{{ t("common.print") }}</button>
      </div>
      <label class="off"><input type="checkbox" v-model="imposeOn" /> {{ t("nav.impose") }}</label>
      <label class="off"><input type="checkbox" v-model="brandOn" /> {{ t("nav.brand") }}</label>
      <label class="off"><input type="checkbox" v-model="desertCards" /> {{ t("nav.cards") }}</label>
    </div>

    <div v-if="open" class="overlay" @click.self="open = false">
      <div class="sheetbar">
        <strong>{{ t("impose.viewTitle", { pages: papers.length }) }}</strong>
        <span class="hint">{{ t("impose.viewHint") }}</span>
        <button class="primary" @click="printNow">{{ t("common.print") }}</button>
        <button @click="open = false">{{ t("impose.close") }}</button>
      </div>
      <div class="strip" @click.self="open = false">
        <figure v-for="(p, i) in papers" :key="p.key">
          <div :ref="(el) => (bigs[i] = el)" class="paper" :style="frameStyle(p, bigH)" />
          <figcaption>
            {{ i + 1 }} · {{ p.imposed ? t("impose.capImposed", { n: p.n }) : t("impose.capSingle") }}
          </figcaption>
        </figure>
      </div>
    </div>
  </div>
</template>

<style scoped>
.impose-preview {
  position: fixed;
  inset-inline-end: 18px;
  bottom: 18px;
  z-index: 40;
  font-size: 14px;
}
.card {
  width: 340px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(40, 25, 10, 0.22);
  padding: 12px 14px;
  color: var(--rock);
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.x {
  border: none;
  background: none;
  font-size: 18px;
  cursor: pointer;
  color: var(--muted);
  padding: 0 4px;
}
.sum {
  margin: 4px 0 10px;
  color: var(--muted);
}
.save {
  display: inline-block;
  margin-inline-start: 6px;
  padding: 1px 8px;
  border-radius: 10px;
  background: #e3f1e8;
  color: #23633f;
  font-weight: 600;
}
.thumbs {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  cursor: zoom-in;
  padding: 10px;
  background: var(--tint);
  border-radius: 8px;
  overflow: hidden;
}
.paper {
  direction: ltr;
  position: relative;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  flex-shrink: 0;
}
.more {
  color: var(--muted);
  font-weight: 600;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.actions button,
.sheetbar button,
.pill {
  border: 1px solid var(--border);
  background: var(--bg-field);
  color: var(--rock);
  border-radius: 8px;
  padding: 6px 12px;
  cursor: pointer;
  font: inherit;
}
.primary {
  background: var(--copper) !important;
  border-color: transparent !important;
  color: var(--on-accent) !important;
  font-weight: 600;
}
.off {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 10px;
  font-size: 12px;
  color: var(--muted);
}
.pill {
  box-shadow: 0 6px 18px rgba(40, 25, 10, 0.2);
  font-weight: 600;
}
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(30, 22, 15, 0.82);
  display: flex;
  flex-direction: column;
}
.sheetbar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 20px;
  background: var(--panel);
  color: var(--rock);
}
.sheetbar .hint {
  flex: 1;
  color: var(--muted);
}
/* Every paper, in rows that scroll down (a single row scrolled only
   sideways, so most papers seemed missing). */
.strip {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-content: flex-start;
  gap: 28px;
  overflow-y: auto;
  padding: 24px 28px;
}
figure {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
figcaption {
  color: #f3e9de;
  font-size: 13px;
}
@media print {
  .impose-preview {
    display: none !important;
  }
}
</style>
