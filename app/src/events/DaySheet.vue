<script setup>
// The game day's sheet: the whole game on one landscape A4, to hold in hand
// outdoors. Station by station: where it is, where its cards hang, its lock,
// what it opens, the code, the answer and the hints; then the locks to bring
// and the timeline. The text shrinks to fit the page, but not below a size
// that reads in hand: a big game goes on over more pages (the table's
// headings again on each), the timeline last.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import "./messages.js";
import "./flowMessages.js";
import PrintSheet from "../components/PrintSheet.vue";
import { lang, tIn } from "../i18n.js";
import { mm, PT_TO_MM, sheetGeometry } from "../print/paper.js";
import { bestSize } from "../print/fillCard.js";
import { challengeOf, settingsOf } from "./events.js";
import { shoppingList, shoppingText } from "./shopping.js";
import { codeOf, locksNeeded } from "./gamepage.js";
import { lockTypeOf } from "./flow.js";
import { stationLabels, warmUps } from "../play/gamelink.js";
import { onPhone, printsPuzzle } from "./mixed.js";
import { printsRule, ruleWorking } from "./codeRule.js";
import "../tools/lockcode/messages.js";

const props = defineProps({
  event: { type: Object, required: true },
});
// In the game's own language, like its cards, whatever the studio's is.
const gameLang = computed(() => props.event.page?.lang || lang.value);
const dir = computed(() => (gameLang.value === "he" ? "rtl" : "ltr"));
const t = (key, params) => tIn(gameLang.value, key, params);
const geo = sheetGeometry("A4", true);
const titleMm = geo.titlePt * PT_TO_MM * 1.9;
const split = (s) => String(s || "").split("\n").map((x) => x.trim()).filter(Boolean);

const needed = computed(() => locksNeeded(props.event));
const nameOf = (st) => {
  const name = challengeOf(st)?.name;
  return name ? name[gameLang.value] || name.en || "" : "";
};
// What each station is called: 1, 2, 3 on the route; 2א 2ב for warm-ups.
const labels = computed(() => stationLabels(props.event.stations.length, warmUps(props.event.stations), gameLang.value));
const rows = computed(() =>
  props.event.stations.map((st, i) => {
    const type = lockTypeOf(st);
    const lock = needed.value.locks.find((l) => l.n === i + 1);
    const keyFrom = lock?.keyFrom ?? -1;
    return {
      n: labels.value[i],
      icon: st.icon || challengeOf(st)?.icon || "",
      title: st.title || nameOf(st),
      challenge: st.title ? nameOf(st) : "",
      location: st.location?.trim() || "",
      places: split(st.cardPlaces),
      lock: type === "none" ? "" : lock ? t(`ev.lockKind.${type}`, { n: lock.size }) : t(`lock.type.${type}`),
      keyFrom: keyFrom >= 0 ? t("ev.day.keyFrom", { n: labels.value[keyFrom] }) : lock?.reuse >= 0 ? t("ev.day.reuse", { n: labels.value[lock.reuse] }) : "",
      opens: st.opens?.trim() || "",
      warmup: !!st.warmup,
      code: codeOf(st),
      answer: st.answer && st.answer !== codeOf(st) ? st.answer : "",
      hints: split(st.hints),
      // A mixed game: on the phone's screen, or pages to hang (and a spare).
      phone: onPhone(props.event, st),
      spare: onPhone(props.event, st) && printsPuzzle(props.event, st),
      rule: printsRule(st),
      // A code from the answer: how one becomes the other.
      working: ruleWorking(st),
    };
  }),
);
// Which stations are on paper and which on the phone, when the game mixes them.
const mixed = computed(() => {
  const phone = rows.value.filter((r) => r.phone).map((r) => r.n);
  if (!phone.length) return null;
  return { paper: rows.value.filter((r) => !r.phone).map((r) => r.n), phone };
});
const kinds = computed(() => needed.value.kinds.map((k) => `${k.count} × ${t(`ev.lockKind.${k.type}`, { n: k.size })}`));
const bring = computed(() => shoppingList(props.event, settingsOf(props.event)).map((x) => shoppingText(x, gameLang.value)));
const timeline = computed(() => split(props.event.page?.timeline).map((l) => l.split("|").map((x) => x.trim())));

// Readable in hand outdoors, printed a little smaller to keep clear of the
// paper's edge: never below MIN.
const MIN = 10;
const MAX = 12;
const root = ref(null);
// The pages: which stations' rows each holds; head: the locks and what to
// bring above the table; tail: the timeline after it.
const pages = ref([{ from: 0, to: Infinity, head: true, tail: true }]);
let alive = true;
let busy = 0;
const fontAll = (els, pt) => els.forEach((el) => (el.style.fontSize = `${pt}pt`));
async function layout() {
  const run = ++busy;
  pages.value = [{ from: 0, to: Infinity, head: true, tail: true }];
  await nextTick();
  const el = root.value?.querySelector(".body");
  if (!alive || run !== busy || !el) return;
  el.style.fontSize = `${MIN}pt`;
  const room = el.clientHeight - 2;
  if (el.scrollHeight > room + 2) {
    // Too much for one page: the rows as they come, a page at a time.
    const table = el.querySelector("table");
    const headH = table.offsetTop;
    const theadH = table.tHead.offsetHeight;
    const heights = [...table.tBodies[0].rows].map((r) => r.offsetHeight);
    const tl = el.querySelector(".timeline");
    const tailH = tl ? tl.offsetHeight + parseFloat(getComputedStyle(tl).marginTop) : 0;
    const out = [];
    let from = 0;
    let used = headH + theadH;
    heights.forEach((h, i) => {
      if (used + h > room && i > from) {
        out.push({ from, to: i, head: !out.length, tail: false });
        from = i;
        used = theadH;
      }
      used += h;
    });
    if (used + tailH <= room || !tl) out.push({ from, to: heights.length, head: !out.length, tail: true });
    else out.push({ from, to: heights.length, head: !out.length, tail: false }, { from: heights.length, to: heights.length, head: false, tail: true });
    pages.value = out;
    await nextTick();
    if (!alive || run !== busy) return;
  }
  // As large as fits, the same on every page; a little air at the edges.
  const bodies = [...root.value.querySelectorAll(".body")];
  const size = Math.min(...bodies.map((b) => bestSize(b, MIN, MAX)));
  fontAll(bodies, Math.max(MIN, Math.floor(size * 0.94 * 4) / 4));
}
watch(() => [rows.value, kinds.value, bring.value, timeline.value], layout, { deep: true, flush: "post" });
onMounted(() => {
  layout();
  document.fonts?.ready.then(layout);
});
onBeforeUnmount(() => (alive = false));
const titleOf = (k) => {
  const name = t("ev.day.title", { name: props.event.page?.title?.trim() || props.event.name });
  return pages.value.length > 1 ? `${name} (${k + 1}/${pages.value.length})` : name;
};
const bodyStyle = {
  top: mm(titleMm + geo.mark + 2),
  bottom: mm(geo.mark),
  left: mm(geo.mark),
  right: mm(geo.mark),
};
</script>

<template>
  <div class="pages" ref="root">
    <PrintSheet v-for="(pg, k) in pages" :key="k" :geo="geo" :dir="dir" :title="titleOf(k)" role="key">
      <div class="body fit" :style="bodyStyle">
        <template v-if="pg.head">
        <p v-if="mixed" class="kinds">
          <b>{{ t("ev.day.mixed") }}</b>
          <span v-if="mixed.paper.length">🖨 {{ t("ev.day.onPaper", { list: mixed.paper.join(", ") }) }}</span>
          <span>📱 {{ t("ev.day.onPhone", { list: mixed.phone.join(", ") }) }}</span>
        </p>
        <p v-if="kinds.length" class="kinds">
          <b>{{ t("ev.day.locks") }}</b> <span v-for="k in kinds" :key="k" class="kind">{{ k }}</span>
        </p>
        <p v-if="bring.length" class="kinds">
          <b>{{ t("ev.day.bring") }}</b> <span v-for="b in bring" :key="b">☐ {{ b }}</span>
        </p>
        </template>
        <table v-if="pg.to > pg.from">
          <thead>
            <tr>
              <th class="no">#</th>
              <th>{{ t("ev.day.station") }}</th>
              <th>{{ t("ev.day.where") }}</th>
              <th>{{ t("ev.day.lock") }}</th>
              <th>{{ t("ev.day.code") }}</th>
              <th>{{ t("ev.day.hints") }}</th>
              <th class="box">✓</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows.slice(pg.from, pg.to)" :key="r.n">
              <td class="no">{{ r.n }}</td>
              <td>
                <b>{{ r.icon }} {{ r.title }}</b>
                <div v-if="r.challenge" class="muted">{{ r.challenge }}</div>
                <div v-if="r.warmup" class="muted">🔸 {{ t("ev.day.warmup") }}</div>
              </td>
              <td>
                <div v-if="r.location">{{ r.location }}</div>
                <div v-if="r.phone">📱 {{ t(r.spare ? "ev.day.phoneSpare" : "ev.day.phone") }}</div>
                <div v-for="(p, j) in r.places" :key="j" class="muted">🃏 {{ p }}</div>
                <div v-if="r.rule" class="muted">🧩 {{ t("ev.day.rule") }}</div>
              </td>
              <td>
                <div v-if="r.lock">{{ r.lock }}</div>
                <div v-if="r.keyFrom" class="muted">{{ r.keyFrom }}</div>
                <div v-if="r.opens" class="muted">→ {{ r.opens }}</div>
              </td>
              <td>
                <div v-if="r.code" class="code" dir="ltr">{{ r.code }}</div>
                <div v-if="r.answer">{{ r.answer }}</div>
                <div v-if="r.working" class="muted working">
                  {{ t(`lc.m.${r.working.method}`) }}:
                  <span v-for="(p, i) in r.working.parts" :key="i" class="sum">
                    <template v-for="([c, v], j) in p.terms" :key="j">
                      <span v-if="j && r.working.method === 'gematria'"> + </span><span v-else-if="j"> </span><bdi>{{ c }}{{ v }}</bdi>
                    </template>
                    <template v-if="p.total"> = <bdi>{{ p.total }}</bdi></template>
                  </span>
                </div>
              </td>
              <td>
                <div v-for="(h, j) in r.hints" :key="j">{{ j + 1 }}. {{ h }}</div>
              </td>
              <td class="box">☐</td>
            </tr>
          </tbody>
        </table>
        <p v-if="pg.tail && timeline.length" class="timeline">
          <b>{{ t("ev.day.timeline") }}</b>
          <span v-for="(x, j) in timeline" :key="j"><b v-if="x[1]">{{ x[0] }}</b> {{ x[1] || x[0] }}</span>
        </p>
      </div>
    </PrintSheet>
  </div>
</template>

<style scoped>
.body {
  position: absolute;
  overflow: hidden;
  font-family: "Heebo", sans-serif;
  font-size: 10pt;
  line-height: 1.3;
  color: #111;
}
.kinds,
.timeline {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em 0.9em;
  align-items: baseline;
  margin: 0 0 0.6em;
}
.timeline {
  margin: 0.7em 0 0;
}
.kind {
  border: 0.25mm solid #999;
  border-radius: 99px;
  padding: 0 0.6em;
  font-weight: 700;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  border: 0.25mm solid #999;
  padding: 0.3em 0.45em;
  text-align: start;
  vertical-align: top;
}
th {
  background: #eee;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.no,
.box {
  text-align: center;
  width: 1.6em;
}
.muted {
  color: #555;
}
.code {
  font-weight: 800;
  font-size: 1.25em;
  letter-spacing: 0.06em;
}
.working {
  font-size: 0.85em;
}
.working .sum + .sum::before {
  content: " · ";
}
</style>
