<script setup>
// A long-lived game's activity, for its organisers and the site's admins:
// how far people got (opened the game → solved each station → finished) and
// when they came (people who started, day by day), from every player the
// server counted. One series each, in the accent colour; a table under each.
import { computed, ref, watch } from "vue";
import "./liveMessages.js";
import { lang, t } from "../i18n.js";
import { getActivity } from "../account/runs.js";

const props = defineProps({
  runId: { type: String, required: true },
  nameOf: { type: Function, required: true }, // station index → its name
  labelOf: { type: Function, default: (i) => i + 1 }, // station index → what it's called (2, 2א)
  stamp: { type: Number, default: 0 }, // changes when the page reloads its run
});

const data = ref(null);
const failed = ref(false);
async function load() {
  try {
    data.value = await getActivity(props.runId);
    failed.value = false;
  } catch {
    failed.value = true;
  }
}
watch(() => [props.runId, props.stamp], load, { immediate: true });

const opened = computed(() => data.value?.funnel.opened || 0);
const pct = (n) => (opened.value ? Math.round((n / opened.value) * 100) : 0);
// The funnel's steps, each against everyone who opened the game.
const steps = computed(() => {
  const f = data.value?.funnel;
  if (!f) return [];
  return [
    { label: t("act.opened"), n: f.opened },
    ...f.solved.map((n, i) => ({ label: t("act.solved", { n: props.labelOf(i), name: props.nameOf(i) }), n, reached: f.reached[i] })),
    { label: t("act.finished"), n: f.finished },
  ];
});
const tried = computed(() => (data.value ? data.value.funnel.reached[0] || 0 : 0));
const solvedAny = computed(() => (data.value ? data.value.funnel.solved[0] || 0 : 0));

const RANGE = { "14": 14, "30": 30, "60": 60 };
const range = ref("30");
const days = computed(() => (data.value?.days || []).slice(-RANGE[range.value]));
const peak = computed(() => Math.max(1, ...days.value.map((d) => d.started)));
const fmtDay = (day, opts = { day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB", opts);
const tip = (d) => t("act.dayTip", { day: fmtDay(d.day, { weekday: "short", day: "numeric", month: "short" }), started: d.started, finished: d.finished });
const inRange = computed(() => days.value.reduce((s, d) => s + d.started, 0));
// A few dates under the bars: the first, the last, and two between.
const ticks = computed(() => {
  const n = days.value.length;
  return n ? [...new Set([0, Math.round(n / 3), Math.round((2 * n) / 3), n - 1])] : [];
});

// "2 days ago", in the page's language.
const ago = (ms) => {
  if (!ms) return t("run.never");
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 45) return t("run.now");
  const rtf = new Intl.RelativeTimeFormat(["he", "es"].includes(lang.value) ? lang.value : "en", { numeric: "auto" });
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  return rtf.format(-Math.round(s / 86400), "day");
};
</script>

<template>
  <section class="card activity">
    <h2>{{ t("act.title") }}</h2>
    <p v-if="failed" class="muted">{{ t("live.err") }}</p>
    <template v-else-if="data">
      <div class="tiles">
        <div><span>{{ t("act.opened") }}</span><strong>{{ opened }}</strong></div>
        <div><span>{{ t("act.tried") }}</span><strong>{{ solvedAny }}</strong><small v-if="opened">{{ pct(solvedAny) }}%</small></div>
        <div><span>{{ t("act.finished") }}</span><strong>{{ data.funnel.finished }}</strong><small v-if="opened">{{ pct(data.funnel.finished) }}%</small></div>
        <div><span>{{ t("act.lastSeen") }}</span><strong class="small">{{ ago(data.lastSeen) }}</strong></div>
      </div>
      <p v-if="!opened" class="muted">{{ t("act.none") }}</p>

      <template v-else>
        <h3>{{ t("act.funnel") }}</h3>
        <p class="muted">{{ t("act.funnelHint", { tried }) }}</p>
        <ol class="funnel">
          <li v-for="(s, i) in steps" :key="i" :title="s.reached != null ? t('act.reachedTip', { reached: s.reached, n: s.n }) : ''">
            <span class="label" dir="auto">{{ s.label }}</span>
            <span class="track"><span class="bar" :style="{ inlineSize: `${pct(s.n)}%` }" /></span>
            <span class="value"><b>{{ s.n }}</b> <small>{{ pct(s.n) }}%</small></span>
          </li>
        </ol>

        <div class="days-head">
          <h3>{{ t("act.days") }}</h3>
          <div class="range" role="radiogroup" :aria-label="t('act.range')">
            <button v-for="(_, k) in RANGE" :key="k" role="radio" :aria-checked="range === k" :class="{ on: range === k }" @click="range = k">
              {{ t("act.lastDays", { n: k }) }}
            </button>
          </div>
        </div>
        <p class="muted">{{ t("act.daysTotal", { n: inRange, days: RANGE[range] }) }}</p>
        <div class="chart" dir="ltr" role="img" :aria-label="t('act.daysAria', { n: inRange, days: RANGE[range] })">
          <span class="peak">{{ peak }}</span>
          <div class="bars">
            <span v-for="d in days" :key="d.day" class="col" :title="tip(d)">
              <span class="bar" :style="{ blockSize: d.started ? `${Math.max(4, (d.started / peak) * 100)}%` : '0' }" />
            </span>
          </div>
          <div class="ticks">
            <span v-for="k in ticks" :key="k" :style="{ insetInlineStart: `${((k + 0.5) / days.length) * 100}%` }">{{ fmtDay(days[k].day) }}</span>
          </div>
        </div>
        <details class="table-view">
          <summary>{{ t("act.asTable") }}</summary>
          <table>
            <thead><tr><th>{{ t("act.day") }}</th><th>{{ t("act.startedCol") }}</th><th>{{ t("act.finishedCol") }}</th></tr></thead>
            <tbody>
              <tr v-for="d in [...days].reverse().filter((x) => x.started || x.finished)" :key="d.day">
                <td>{{ fmtDay(d.day, { weekday: "short", day: "numeric", month: "short" }) }}</td><td>{{ d.started }}</td><td>{{ d.finished }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
    </template>
    <p v-else class="muted">…</p>
  </section>
</template>

<style scoped>
.activity h3 {
  margin: 18px 0 2px;
  font-size: var(--fs-lg, 16px);
}
.activity .muted {
  color: var(--ink-muted);
  margin: 0 0 8px;
  font-size: var(--fs-sm, 13px);
}
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
  margin: 8px 0 4px;
}
.tiles div {
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--bg-surface);
}
.tiles span {
  font-size: var(--fs-sm, 13px);
  color: var(--ink-muted);
}
.tiles strong {
  font-size: 28px;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}
.tiles strong.small {
  font-size: 18px;
  padding-top: 6px;
}
.tiles small {
  color: var(--ink-muted);
}
.funnel {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  display: grid;
  gap: 2px;
}
.funnel li {
  display: grid;
  grid-template-columns: minmax(120px, 34%) 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 3px 0;
}
.funnel .label {
  font-size: var(--fs-md, 14px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.funnel .track {
  block-size: 14px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--ink-muted) 10%, transparent);
  overflow: hidden;
}
.funnel .bar {
  display: block;
  block-size: 100%;
  border-start-end-radius: 4px;
  border-end-end-radius: 4px;
  background: var(--accent-primary);
}
.funnel .value {
  min-inline-size: 70px;
  text-align: end;
  font-variant-numeric: tabular-nums;
}
.funnel .value small {
  color: var(--ink-muted);
}
.days-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.range {
  display: inline-flex;
  gap: 4px;
}
.range button {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: var(--fs-sm, 13px);
}
.range button.on {
  background: var(--ink-primary);
  color: var(--bg-card);
}
.chart {
  position: relative;
  padding: 6px 0 22px;
}
.peak {
  position: absolute;
  inset-block-start: 0;
  inset-inline-start: 0;
  font-size: 11px;
  color: var(--ink-muted);
}
.bars {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  block-size: 120px;
  border-block-end: 1px solid color-mix(in srgb, var(--ink-muted) 35%, transparent);
  padding-inline-start: 18px;
}
.bars .col {
  flex: 1;
  block-size: 100%;
  display: flex;
  align-items: flex-end;
  cursor: default;
}
.bars .col:hover {
  background: color-mix(in srgb, var(--ink-muted) 8%, transparent);
}
.bars .bar {
  inline-size: 100%;
  border-radius: 4px 4px 0 0;
  background: var(--accent-primary);
}
.ticks {
  position: absolute;
  inset-inline: 18px 0;
  inset-block-end: 0;
  block-size: 18px;
}
.ticks span {
  position: absolute;
  transform: translateX(-50%);
  font-size: 11px;
  color: var(--ink-muted);
  white-space: nowrap;
}
.table-view {
  margin-top: 6px;
  font-size: var(--fs-sm, 13px);
}
.table-view table {
  margin-top: 6px;
}
</style>
