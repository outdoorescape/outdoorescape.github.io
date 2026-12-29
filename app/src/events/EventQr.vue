<script setup>
// QR cards to print: one to start the game on a phone, and one for each
// station, to stick where the station is. Each station's card carries that
// station, locked with the answer of the one before.
import { computed, onMounted, ref } from "vue";
import "./messages.js";
import "./playMessages.js";
import "./publishMessages.js";
import PrintSheet from "../components/PrintSheet.vue";
import { lang, t, tIn } from "../i18n.js";
import { sheetGeometry, mm, usePageSize } from "../print/paper.js";
import { buildPlay, eventLabels, playBase, releaseLink, releaseOf, startLink, stationLink } from "../play/gamelink.js";
import { qrPath } from "../play/qr.js";
import { gameUrls, PLAY } from "../publish/github.js";
import { challengeOf, findEvent, settingsOf } from "./events.js";

const props = defineProps({ eventId: { type: String, required: true } });
const event = computed(() => findEvent(props.eventId));
const pageLang = computed(() => event.value?.page?.lang || lang.value);
const sheetT = (key, params) => tIn(pageLang.value, key, params);
const geo = sheetGeometry("A6");
usePageSize(() => "A6");

const cards = ref([]);
const busy = ref(true);
const short = ref(false);
onMounted(async () => {
  const ev = event.value;
  if (!ev) return;
  ev.play ||= {};
  ev.play.id ||= Math.random().toString(36).slice(2, 10);
  const nameOf = (type) => challengeOf({ type })?.name[pageLang.value] || "";
  // A published game is fetched from the site, so its codes hold only the
  // address; otherwise each code carries its station.
  const urls = ev.publish?.slug && gameUrls(ev.publish.slug, PLAY);
  const built = urls ? null : await buildPlay(ev, { nameOf, settingsOf: settingsOf(ev) });
  const base = playBase();
  const startUrl = urls ? urls.play : await startLink(base, built);
  const stationUrl = (i) => (urls ? urls.station(i) : stationLink(base, built, i));
  const list = [{ kind: "start", qr: qrPath(startUrl) }];
  const names = eventLabels(ev, lang.value);
  for (let i = 0; i < ev.stations.length; i++) {
    const st = ev.stations[i];
    const title = st.title || nameOf(st.type);
    const icon = st.icon || challengeOf(st)?.icon;
    list.push({ kind: "station", n: names[i], title, icon, qr: qrPath(await stationUrl(i)) });
    // A station the organisers open: a card to hang at its place (or keep
    // in a pocket), whose code opens its challenge on the phone.
    const code = releaseOf(st);
    // Hidden in an NFC tag instead: no card to give it away.
    if (code && !st.nfc) list.push({ kind: "release", n: names[i], title, icon, code, qr: qrPath(releaseLink(base, ev.play.id, i, code)) });
  }
  short.value = !!urls;
  cards.value = list;
  busy.value = false;
});
const qrMm = geo.frameW - 2 * geo.mark - 6;
const doPrint = () => window.print();
const dir = computed(() => (pageLang.value === "he" ? "rtl" : "ltr"));
const biggest = computed(() => Math.max(0, ...cards.value.map((c) => c.qr.modules)));
</script>

<template>
  <main class="qr-page">
    <div class="bar">
      <a :href="`#/event/${eventId}`">{{ lang === "he" ? "→" : "←" }} {{ t("ev.back", { name: event?.name || "" }) }}</a>
      <span class="hint">{{ t("play.qrPageHint", { n: biggest }) }}<template v-if="short">{{ " " + t("pub.qrShort") }}</template></span>
      <button class="primary" :disabled="busy" @click="doPrint">🖨 {{ t("ev.printNow") }}</button>
    </div>
    <p v-if="busy" class="hint wait">…</p>
    <div class="pages">
      <PrintSheet
        v-for="(c, i) in cards"
        :key="i"
        :geo="geo"
        :dir="dir"
        :title="event?.page?.title || event?.name"
        :label="c.kind === 'start' ? t('play.cardStart') : c.kind === 'release' ? t('play.cardRelease', { n: c.n }) : t('ev.station', { n: c.n })"
      >
        <div class="card" :style="{ top: mm(geo.titlePt * 0.3528 * 1.9 + geo.mark + 1), left: mm(geo.mark), right: mm(geo.mark) }">
          <div v-if="c.kind === 'start'" class="head">
            <span class="big">📱</span>
            <span class="what">{{ sheetT("play.sheet.start") }}</span>
          </div>
          <div v-else class="head">
            <span class="big num">{{ c.n }}</span>
            <span class="what">{{ c.kind === "release" ? "🔓" : c.icon }} {{ c.title }}</span>
          </div>
          <svg :viewBox="`0 0 ${c.qr.size} ${c.qr.size}`" :style="{ width: mm(qrMm), height: mm(qrMm) }" shape-rendering="crispEdges" aria-hidden="true">
            <rect :width="c.qr.size" :height="c.qr.size" fill="#fff" />
            <path :d="c.qr.path" fill="#000" />
          </svg>
          <p class="scan">{{ sheetT(c.kind === "start" ? "play.sheet.scanStart" : c.kind === "release" ? "play.sheet.scanRelease" : "play.sheet.scanStation") }}</p>
          <p v-if="c.kind === 'release'" class="scan code">{{ sheetT("play.sheet.releaseCode", { code: c.code }) }}</p>
        </div>
      </PrintSheet>
    </div>
  </main>
</template>

<style scoped>
.qr-page {
  padding-bottom: 40px;
}
.bar {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 10px 18px;
  background: var(--tint);
  border-bottom: 1px solid var(--border);
}
.bar a {
  color: var(--rock);
  font-weight: 600;
  text-decoration: none;
}
.bar .hint {
  flex: 1;
}
.hint {
  color: var(--muted);
  font-size: 13px;
}
.wait {
  padding: 20px;
}
.card {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2.5mm;
  text-align: center;
  font-family: system-ui, "Segoe UI", Arial, sans-serif;
}
.head {
  display: flex;
  align-items: center;
  gap: 3mm;
}
.big {
  font-size: 20pt;
  font-weight: 800;
}
.num {
  width: 11mm;
  height: 11mm;
  border-radius: 50%;
  border: 0.7mm solid #111;
  display: grid;
  place-items: center;
  font-size: 16pt;
}
.what {
  font-size: 12pt;
  font-weight: 700;
}
.scan {
  margin: 0;
  font-size: 8.5pt;
  color: #333;
}
@media print {
  .bar,
  .wait {
    display: none;
  }
}
</style>
