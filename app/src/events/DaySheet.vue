<script setup>
// The game day's sheet: the whole game on one landscape A4, to hold in hand
// outdoors. Station by station: where it is, where its cards hang, its lock,
// what it opens, the code, the answer and the hints; then the locks to bring
// and the timeline. The text shrinks until it all fits on the page.
import { computed, ref } from "vue";
import "./messages.js";
import "./flowMessages.js";
import PrintSheet from "../components/PrintSheet.vue";
import { lang, tIn } from "../i18n.js";
import { mm, PT_TO_MM, sheetGeometry } from "../print/paper.js";
import { useFillCard } from "../print/fillCard.js";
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
// What each station is called: 1, 2, 3 on the route; 2א 2ב for warm-ups.
const labels = computed(() => stationLabels(props.event.stations.length, warmUps(props.event.stations), gameLang.value === "he" ? "he" : "en"));
const rows = computed(() =>
  props.event.stations.map((st, i) => {
    const type = lockTypeOf(st);
    const lock = needed.value.locks.find((l) => l.n === i + 1);
    const keyFrom = lock?.keyFrom ?? -1;
    return {
      n: labels.value[i],
      icon: st.icon || challengeOf(st)?.icon || "",
      title: st.title || challengeOf(st)?.name[gameLang.value] || "",
      challenge: st.title ? challengeOf(st)?.name[gameLang.value] || "" : "",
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

const root = ref(null);
useFillCard(root, () => ({ min: 6, max: 11 }), () => [rows.value, kinds.value, bring.value, timeline.value]);
const bodyStyle = {
  top: mm(titleMm + geo.mark + 2),
  bottom: mm(geo.mark),
  left: mm(geo.mark),
  right: mm(geo.mark),
};
</script>

<template>
  <div class="pages" ref="root">
    <PrintSheet :geo="geo" :dir="dir" :title="t('ev.day.title', { name: event.page?.title?.trim() || event.name })" role="key">
      <div class="body fit" :style="bodyStyle">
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
        <table>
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
            <tr v-for="r in rows" :key="r.n">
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
        <p v-if="timeline.length" class="timeline">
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
