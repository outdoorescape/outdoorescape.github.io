<script setup>
// One printable page at true size (mm), with (when asked for) registration
// marks in the corners of the safe frame so stacked sheets can be lined up.
import { computed, inject, onBeforeUnmount, onMounted, ref } from "vue";
import { PT_TO_MM } from "../print/paper.js";
import { brandOn, BRAND_TEXT, BRAND_URL } from "../print/brand.js";
import { desertCards } from "../print/cardStyle.js";

const props = defineProps({
  geo: { type: Object, required: true },
  title: { type: String, default: "" },
  label: { type: String, default: "" },
  dir: { type: String, default: "rtl" }, // direction of the printed content
  role: { type: String, default: "puzzle" }, // puzzle | key (for the game master); an event prints them apart
  // The + marks in the corners, for sheets laid one on another (an overlay, a grille) to line them up.
  marks: { type: Boolean, default: false },
  // Printed on transparency film: it never shares a page with paper sheets.
  film: { type: Boolean, default: false },
});

// In an event's print packet: the station's number, for a corner of the page,
// and (stationCards) which of the station's pages this is and where it goes.
const stationTagBase = inject("stationTag", "");
const cards = inject("stationCards", null);
// In a whole game's packet: every puzzle card numbered through the game, with its name.
const game = inject("gameCards", null);
// A team's game (teams on different routes): its colour and mark on the players' cards.
const teamMark = inject("teamMark", null);
// A game's own colour theme, for its cards (else the studio's).
const cardTheme = inject("cardTheme", null);
const team = computed(() => (props.role === "puzzle" && teamMark ? teamMark : null));
const sheetEl = ref(null);
// The sticker spot's tooltip: Hebrew on a right-to-left page, else the page's language.
const glowTitle = computed(() =>
  props.dir === "rtl" ? "מדבקה זוהרת" : globalThis.document?.documentElement.lang === "es" ? "pegatina fluorescente" : "glow sticker",
);
const mine = () => cards && props.role === cards.role;
// A warm-up's cards stay out of the game's count: skipping one leaves no gap.
const warmCard = () => !!(game && props.role === game.role && cards?.warmup);
const inGame = () => game && props.role === game.role && !cards?.warmup;
onMounted(() => {
  if (!sheetEl.value) return;
  if (mine()) cards.sheets.push(sheetEl.value);
  if (inGame()) game.sheets.push(sheetEl.value);
});
onBeforeUnmount(() => {
  for (const list of [mine() && cards.sheets, inGame() && game.sheets]) {
    const k = list ? list.indexOf(sheetEl.value) : -1;
    if (k >= 0) list.splice(k, 1);
  }
});
const inOrder = (list) => [...list].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
const order = computed(() => {
  if (!mine()) return { k: -1, n: 0 };
  const list = inOrder(cards.sheets);
  return { k: list.indexOf(sheetEl.value), n: list.length };
});
// An evening station's cards, read by torchlight (puzzle pages only).
const night = computed(() => !!(mine() && cards.night));
const place = computed(() => {
  const list = cards?.places || [];
  const { k } = order.value;
  if (!list.length || k < 0) return "";
  return list.length === 1 ? list[0] : list[k] || "";
});
const stationTag = computed(() => {
  const { k, n } = order.value;
  if (!stationTagBase) return "";
  // Numbered through the game, as on the Timna cards: "Lost map · card 3/12 · station 2".
  if (inGame()) {
    const list = inOrder(game.sheets);
    const g = list.indexOf(sheetEl.value);
    if (g >= 0) return [game.name, game.cardWord(g + 1, list.length), stationTagBase].filter(Boolean).join(" · ");
  }
  const own = n > 1 && k >= 0 ? `${stationTagBase} · ${cards.pageWord(k + 1, n)}` : stationTagBase;
  return warmCard() ? [game.name, own].filter(Boolean).join(" · ") : own;
});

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

// The logo and address in the bottom margin, opposite the station number.
// Desert cards: the cut line runs a quarter of the margin in from the edge,
// and the logo, tag and place sit in the band between it and the content, so
// they stay on the card once it's cut out.
const cutAt = computed(() => Math.min(props.geo.marginX, props.geo.marginY) * 0.28);
const band = computed(() => (desertCards.value ? props.geo.marginY * 0.64 : props.geo.marginY / 2));
const brandStyle = computed(() => {
  const h = Math.min(4, props.geo.marginY * 0.42);
  return { bottom: mm(Math.max(1.5, band.value - h / 2)), height: mm(h), fontSize: mm(h * 0.62) };
});

// A night card's glow-sticker spot: inside the frame (1.2 mm thick, at the
// cut line), at the top, on the side away from the place.
const glowStyle = computed(() => {
  const h = Math.max(3.5, Math.min(6, props.geo.marginY - cutAt.value - 2.2));
  return { top: mm(cutAt.value + 1.8), insetInlineEnd: mm(cutAt.value + 3), height: mm(h), fontSize: mm(Math.min(2.6, h * 0.5)) };
});

// Where the page goes, in the top margin, the way the Timna cards show it.
const placeStyle = computed(() => {
  const h = Math.min(5, props.geo.marginY * 0.55);
  return {
    top: mm(Math.max(1.2, band.value - h / 2)),
    insetInlineStart: mm(props.geo.marginX),
    height: mm(h),
    lineHeight: mm(h - 0.6),
    fontSize: mm(h * 0.55),
    maxWidth: mm(props.geo.frameW),
  };
});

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
  <section ref="sheetEl" class="sheet" :class="{ desert: desertCards, night }" :dir="dir" :data-theme="cardTheme || undefined" :data-role="role" :data-film="film || undefined" :style="{ width: mm(geo.w), height: mm(geo.h - 0.5), page: pageName, '--cut-inset': mm(cutAt) }">
    <div
      class="safe-frame"
      :style="{ top: mm(geo.marginY), left: mm(geo.marginX), width: mm(geo.frameW), height: mm(geo.frameH) }"
    >
      <div v-for="(pos, i) in marks ? corners : []" :key="i" class="reg-mark" :style="{ ...markStyle, ...pos }">+</div>
      <div v-if="title || (desertCards && place)" class="sheet-title" :style="titleStyle">
        <span class="title-text">{{ title }}</span>
        <span v-if="desertCards && place" class="place-in"><bdi>📍 {{ place }}</bdi></span>
      </div>
      <slot />
    </div>
    <a v-if="brandOn" class="brand" :href="BRAND_URL" target="_blank" rel="noopener" :style="brandStyle">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <rect width="44" height="44" rx="12" fill="#000" />
        <g transform="translate(8 8) scale(0.7778)">
          <circle cx="18" cy="18" r="14.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-dasharray="3 2" />
          <path d="M18 3.5V6.5M18 29.5V32.5M3.5 18H6.5M29.5 18H32.5" stroke="#fff" stroke-width="1.6" stroke-linecap="round" />
          <path d="M8.5 24.5L15 13.5L19.2 19.8L22.5 15.2L27.5 24.5H8.5Z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round" />
          <polygon points="18,7 20.2,13 18,11.5 15.8,13" fill="#fff" />
        </g>
      </svg>
      <bdi>Outdoor Escape · {{ BRAND_TEXT }}</bdi>
    </a>
    <div v-if="place && !desertCards" class="place" :style="placeStyle"><bdi>📍 {{ place }}</bdi></div>
    <div v-if="team" class="team-mark" :style="{ top: mm(cutAt + 1.6), '--team': team.colour }">
      <span class="team-shape">{{ team.mark }}</span> {{ team.name }}
    </div>
    <!-- A place for a glow-in-the-dark sticker, to find the card in the dark:
         inside the card's frame, in the band above the content, marked with a moon. -->
    <div v-if="night" class="glow-spot" :style="glowStyle">
      <span class="glow-ring" :title="glowTitle">
        <!-- A crescent moon: the sticker's place, no words needed. -->
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.2 3.2a7.4 7.4 0 1 0 3.6 11.6A6 6 0 0 1 13.2 3.2Z" fill="none" stroke="#000" stroke-width="1.5" stroke-linejoin="round" /></svg>
      </span>
    </div>
    <div v-if="stationTag" class="station-tag" :style="{ bottom: mm(Math.max(2, band - 1.5)) }">{{ night ? "🌙 " : "" }}{{ stationTag }}</div>
  </section>
</template>

<style scoped>
.page-label {
  font-size: 13px;
  color: var(--muted);
  font-weight: 600;
  margin-bottom: -12px;
}
/* The colours and font a card's content may use (see the short-card tools):
   plain black and white, or the colour theme's palette on coloured cards. */
/* A game's theme on its own sheet: paper is always light. */
.sheet[data-theme] {
  color-scheme: light;
}
.sheet {
  --card-font: "Heebo", Arial, sans-serif;
  --card-ink: #111;
  --card-accent: #111;
  --card-tint: #e6e6e6;
  --card-rule: #000;
  --card-panel: transparent;
  --card-panel-rule: transparent;
  --card-digit-bg: #fff;
  --card-digit-ink: #000;
  --card-slot-bg: #fff;
  --card-slot-rule: #000;
  --card-board-light: #fff;
  --card-board-dark: #c9c9c9;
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
.place {
  position: absolute;
  box-sizing: border-box;
  padding: 0 2.2mm;
  border: 0.3mm solid #444;
  border-radius: 999px;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  color: #222;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.station-tag {
  position: absolute;
  inset-inline-end: 6mm;
  font-family: "Heebo", Arial, sans-serif;
  font-size: 7pt;
  color: #888;
}
.brand {
  position: absolute;
  inset-inline-start: 6mm;
  display: flex;
  align-items: center;
  gap: 0.35em;
  color: #666;
  text-decoration: none;
  font-family: "Heebo", Arial, sans-serif;
  white-space: nowrap;
}
.brand svg {
  height: 100%;
  width: auto;
  flex: none;
}
.reg-mark {
  position: absolute;
  text-align: center;
  font-weight: bold;
  color: #000;
  font-family: "Heebo", Arial, sans-serif;
  user-select: none;
}
.sheet-title {
  position: absolute;
  border-bottom: 1.2pt solid #222;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: bold;
  white-space: nowrap;
  overflow: hidden;
}

/* Coloured cards ("desert" in the code, after the Timna game's): the cut line
   runs round the page in the margin, rounded and dashed. Their colours come
   from the studio's colour theme: its main accent for headings and the cut
   line, its second accent for the place pill, its surface for the panels. Paper
   stays light and ink dark whatever the theme. */
.sheet.desert::before {
  content: "";
  position: absolute;
  inset: var(--cut-inset, 3.5mm);
  border: 0.55mm dashed var(--card-accent);
  border-radius: 4.5mm;
  pointer-events: none;
}
.sheet.desert {
  --c-accent: var(--accent-primary, #9e3b18);
  --c-pill: var(--accent-secondary, #1e6b68);
  --c-ink: var(--ink-primary, #26201d);
  --c-muted: var(--ink-muted, #6b574c);
  --c-surface: var(--bg-surface, #efe0d1);
  --card-font: "Heebo", Arial, sans-serif;
  --card-ink: var(--c-ink);
  --card-accent: var(--c-accent);
  --card-pill: var(--c-pill);
  --card-muted: var(--c-muted);
  --card-tint: color-mix(in srgb, var(--c-surface) 85%, var(--c-pill));
  --card-rule: color-mix(in srgb, var(--c-accent) 40%, white);
  --card-panel: color-mix(in srgb, var(--c-surface) 60%, white);
  --card-panel-rule: color-mix(in srgb, var(--c-surface) 70%, var(--c-pill));
  --card-digit-bg: var(--c-ink);
  --card-digit-ink: #fff;
  --card-slot-bg: var(--card-panel);
  --card-slot-rule: var(--c-accent);
  /* The board in the theme's quiet colours: its surface and its muted ink. */
  --card-board-light: color-mix(in srgb, var(--c-surface) 55%, white);
  --card-board-dark: color-mix(in srgb, var(--c-muted) 45%, var(--c-surface));
  color: var(--card-ink);
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
/* Sandstone: exactly the Timna cards' colours, wooden chess board and all. */
[data-theme="sandstone"] .sheet.desert:not([data-theme]),
.sheet.desert[data-theme="sandstone"] {
  --card-pill: #c86d44;
  --card-tint: #efe0d1;
  --card-rule: #c9a58c;
  --card-panel: #f7ece1;
  --card-panel-rule: #e2c9b5;
  --card-digit-ink: #fffdfb;
  --card-board-light: #f0d9b5;
  --card-board-dark: #b58863;
}
/* Night is dark on screen; on paper it keeps its warm accents with dark ink. */
[data-theme="night"] .sheet.desert:not([data-theme]),
.sheet.desert[data-theme="night"] {
  --c-accent: #b4562a;
  --c-pill: #3f7d66;
  --c-ink: #1f1a16;
  --c-muted: #5b544c;
  --c-surface: #f1e9dc;
}
/* Scissors on the cut line, as the Timna cards say "cut and laminate". */
.sheet.desert::after {
  content: "✂";
  position: absolute;
  top: var(--cut-inset, 3.5mm);
  inset-inline-end: 9mm;
  transform: translateY(-52%);
  padding: 0 0.8mm;
  background: #fff;
  color: var(--card-accent);
  font-size: 9pt;
  line-height: 1;
}
/* Desert cards: the place sits on the title's line, as a filled pill at the far end. */
.sheet-title {
  display: flex;
  align-items: flex-end;
  gap: 2mm;
}
.title-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.place-in {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 60%;
  margin-bottom: 0.15em;
  padding: 0.12em 0.7em;
  border-radius: 999px;
  background: var(--card-pill);
  color: #fff;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 0.78em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sheet.desert .sheet-title {
  font-family: "Rubik", "Heebo", Arial, sans-serif;
  font-weight: 800;
  color: var(--card-accent);
  border-bottom: 0.45mm solid var(--card-panel-rule);
}
.sheet.desert .place {
  background: var(--card-pill);
  border-color: var(--card-pill);
  color: #fff;
  font-family: "Heebo", Arial, sans-serif;
}
.sheet.desert .station-tag,
.sheet.desert .brand {
  color: var(--card-muted);
  font-family: "Heebo", Arial, sans-serif;
}
.sheet.desert .reg-mark {
  color: var(--card-pill);
}

/* Night cards, for evening stations read by torch or headlamp: white paper
   (no ink-hungry dark fills), black ink and one deep blue, no light tints
   that fade in warm light, and no reds, which vanish under a red headlamp.
   A solid, thick frame finds the card's edge in the dark, and a dashed spot
   in the corner takes a glow-in-the-dark or reflective sticker. Write-in
   lines are drawn thick and black. */
.sheet.night {
  --c-accent: #0b2f6b;
  --c-pill: #0b2f6b;
  --c-ink: #000;
  --c-muted: #1c1c1c;
  --c-surface: #fff;
  --card-ink: #000;
  --card-accent: #0b2f6b;
  --card-pill: #0b2f6b;
  --card-muted: #1c1c1c;
  --card-tint: #fff;
  --card-rule: #000;
  --card-panel: #fff;
  --card-panel-rule: #000;
  --card-digit-bg: #000;
  --card-digit-ink: #fff;
  --card-slot-bg: #fff;
  --card-slot-rule: #000;
  --card-board-light: #fff;
  --card-board-dark: #8a8a8a;
  /* The lines players write on: thick and black, to see by torchlight. */
  --write-line: 0.9pt solid #000;
  color: #000;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.sheet.night::before {
  content: "";
  position: absolute;
  inset: var(--cut-inset, 3.5mm);
  border: 1.2mm solid #000;
  border-radius: 4.5mm;
  pointer-events: none;
}
.sheet.night::after {
  display: none;
}
.sheet.night .sheet-title {
  color: #000;
  font-weight: 900;
  border-bottom: 0.8mm solid #000;
}
.sheet.night .place-in,
.sheet.night .place {
  background: #000;
  border-color: #000;
  color: #fff;
}
.sheet.night .station-tag,
.sheet.night .brand {
  color: #000;
  font-weight: 700;
}
/* A team's card: its colour and its shape (for black-and-white printers). */
.team-mark {
  position: absolute;
  inset-inline-start: 9mm;
  padding: 0.6mm 3mm;
  border-radius: 999px;
  background: var(--team);
  color: #fff;
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 800;
  font-size: 9pt;
  line-height: 1.3;
  white-space: nowrap;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.team-shape {
  font-size: 10pt;
}
.glow-spot {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 1.2mm;
  color: #000;
  line-height: 1;
  white-space: nowrap;
}
.glow-ring {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  aspect-ratio: 1;
  border: 0.35mm dashed #000;
  border-radius: 50%;
  box-sizing: border-box;
}
.glow-ring svg {
  width: 62%;
  height: 62%;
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
