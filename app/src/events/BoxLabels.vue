<script setup>
// Labels for the boxes: one for each physical lock in the game, to cut out
// and stick on the box (or pouch) it closes. No codes: players see them.
import { computed } from "vue";
import "./messages.js";
import "./flowMessages.js";
import PrintSheet from "../components/PrintSheet.vue";
import { lang, tIn } from "../i18n.js";
import { stationLabels, warmUps } from "../play/route.js";
import { mm, PT_TO_MM, sheetGeometry } from "../print/paper.js";
import { locksNeeded } from "./gamepage.js";

const props = defineProps({
  event: { type: Object, required: true },
});
// In the game's own language, like its cards, whatever the studio's is.
const gameLang = computed(() => props.event.page?.lang || lang.value);
const dir = computed(() => (gameLang.value === "he" ? "rtl" : "ltr"));
const t = (key, params) => tIn(gameLang.value, key, params);
const geo = sheetGeometry("A4");
const titleMm = geo.titlePt * PT_TO_MM * 1.9;
const COLS = 2;
const ROWS = 4;

// What each station is called: 1, 2, 2א.
const names = computed(() => stationLabels((props.event.stations || []).length, warmUps(props.event.stations || []), gameLang.value));
const labels = computed(() =>
  locksNeeded(props.event).locks.map((l) => ({
    n: l.n,
    icon: l.station.icon || "",
    box: l.station.opens?.trim() || t("ev.label.box", { n: names.value[l.n - 1] }),
    kind: [t(`ev.lockKind.${l.type}`, { n: l.size }), l.reuse >= 0 ? t("ev.label.reuse", { n: names.value[l.reuse] }) : ""].filter(Boolean).join(" · "),
    station: [t("ev.station", { n: names.value[l.n - 1] }), l.station.title].filter(Boolean).join(" · "),
  })),
);
const pages = computed(() => {
  const out = [];
  for (let i = 0; i < labels.value.length; i += COLS * ROWS) out.push(labels.value.slice(i, i + COLS * ROWS));
  return out;
});
const gridStyle = {
  top: mm(titleMm + geo.mark + 2),
  bottom: mm(geo.mark),
  left: mm(geo.mark),
  right: mm(geo.mark),
  gridTemplateColumns: `repeat(${COLS}, 1fr)`,
  gridTemplateRows: `repeat(${ROWS}, 1fr)`,
};
</script>

<template>
  <p v-if="!labels.length" class="none">{{ t("ev.label.none") }}</p>
  <div v-for="(page, p) in pages" :key="p" class="pages">
    <PrintSheet :geo="geo" :dir="dir" :title="t('ev.label.title', { name: event.page?.title?.trim() || event.name })" role="key">
      <div class="grid" :style="gridStyle">
        <div v-for="l in page" :key="l.n" class="label">
          <span class="no">{{ l.n }}</span>
          <strong class="box">{{ l.box }}</strong>
          <span class="kind">{{ l.kind }}</span>
          <span class="station">{{ l.icon }} {{ l.station }}</span>
        </div>
      </div>
    </PrintSheet>
  </div>
</template>

<style scoped>
.grid {
  position: absolute;
  display: grid;
}
.label {
  border: 0.3mm dashed #999;
  margin: -0.15mm;
  padding: 5mm 6mm;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2.5mm;
  text-align: center;
  font-family: var(--card-font, "Heebo", sans-serif);
  color: var(--card-ink, #111);
  background: var(--card-tint, transparent);
  min-height: 0;
  overflow: hidden;
}
.no {
  width: 13mm;
  height: 13mm;
  border-radius: 50%;
  background: var(--card-accent, #111);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20pt;
  font-weight: 800;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.box {
  font-size: 20pt;
  font-weight: 800;
  line-height: 1.15;
}
.kind {
  font-size: 12pt;
  font-weight: 700;
  color: var(--card-accent, #111);
}
.station {
  font-size: 10pt;
  color: var(--card-muted, #555);
}
.none {
  padding: 40px;
  color: var(--muted);
}
</style>
