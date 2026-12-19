<script setup>
// One printable page at true size (mm), with registration marks in the corners
// of the safe frame so stacked sheets can be lined up.
import { computed, inject } from "vue";
import { PT_TO_MM } from "../print/paper.js";

const props = defineProps({
  geo: { type: Object, required: true },
  title: { type: String, default: "" },
  label: { type: String, default: "" },
  dir: { type: String, default: "rtl" }, // direction of the printed content
  role: { type: String, default: "puzzle" }, // puzzle | key (for the game master); an event prints them apart
});

// In an event's print packet: the station's number, for a corner of the page.
const stationTag = inject("stationTag", "");

// The sheet's named page (see style.css), so mixed sizes print correctly.
const pageName = computed(() => `${props.geo.paper || "A4"}-${props.geo.landscape ? "landscape" : "portrait"}`);

const mm = (v) => `${v.toFixed(2)}mm`;

const corners = [
  { top: 0, left: 0 },
  { top: 0, right: 0 },
  { bottom: 0, left: 0 },
  { bottom: 0, right: 0 },
];

const markStyle = computed(() => ({
  width: mm(props.geo.mark),
  height: mm(props.geo.mark),
  lineHeight: mm(props.geo.mark),
  fontSize: mm(props.geo.mark * 1.1),
}));

const titleStyle = computed(() => ({
  top: mm(props.geo.mark * 0.6),
  left: mm(props.geo.mark),
  right: mm(props.geo.mark),
  fontSize: `${props.geo.titlePt}pt`,
  paddingBottom: mm(props.geo.titlePt * PT_TO_MM * 0.25),
}));
</script>

<template>
  <div class="page-label" v-if="label" :data-role="role">{{ label }}</div>
  <section class="sheet" :dir="dir" :data-role="role" :style="{ width: mm(geo.w), height: mm(geo.h - 0.5), page: pageName }">
    <div
      class="safe-frame"
      :style="{ top: mm(geo.marginY), left: mm(geo.marginX), width: mm(geo.frameW), height: mm(geo.frameH) }"
    >
      <div v-for="(pos, i) in corners" :key="i" class="reg-mark" :style="{ ...markStyle, ...pos }">+</div>
      <div v-if="title" class="sheet-title" :style="titleStyle">{{ title }}</div>
      <slot />
    </div>
    <div v-if="stationTag" class="station-tag" :style="{ bottom: mm(Math.max(2, geo.marginY / 2 - 1.5)) }">{{ stationTag }}</div>
  </section>
</template>

<style scoped>
.page-label {
  font-size: 13px;
  color: var(--muted);
  font-weight: 600;
  margin-bottom: -12px;
}
.sheet {
  position: relative;
  background: #fff;
  color: #111;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.14);
  overflow: hidden;
  flex-shrink: 0;
}
.safe-frame {
  position: absolute;
}
.station-tag {
  position: absolute;
  inset-inline-end: 6mm;
  font-family: Arial, sans-serif;
  font-size: 7pt;
  color: #888;
}
.reg-mark {
  position: absolute;
  text-align: center;
  font-weight: bold;
  color: #000;
  font-family: Arial, sans-serif;
  user-select: none;
}
.sheet-title {
  position: absolute;
  border-bottom: 1.2pt solid #222;
  font-family: "David", "Frank Ruhl Libre", "Times New Roman", serif;
  font-weight: bold;
  white-space: nowrap;
  overflow: hidden;
}

@media print {
  .page-label {
    display: none;
  }
  .sheet {
    box-shadow: none;
    break-after: page;
    page-break-after: always;
  }
}
</style>
