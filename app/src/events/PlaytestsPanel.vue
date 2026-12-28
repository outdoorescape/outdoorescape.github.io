<script setup>
// The event's playtests, summed up station by station: where players took
// longest, and how many hints and wrong answers it cost them.
import { computed } from "vue";
import "./playtestMessages.js";
import { lang, t } from "../i18n.js";
import { eventLabels } from "../play/route.js";
import { clock, duration, summarize } from "../play/report.js";

const props = defineProps({ event: { type: Object, required: true } });
const names = computed(() => eventLabels(props.event, lang.value));
const list = computed(() => props.event.playtests || []);
const sum = computed(() => summarize(list.value, props.event.stations.length));
const when = (ms) => new Date(ms).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang.value] || "en-GB", { dateStyle: "medium", timeStyle: "short" });
function remove(p) {
  if (!confirm(t("pt.removeAsk"))) return;
  props.event.playtests = list.value.filter((x) => x !== p);
}
</script>

<template>
  <div class="playtests">
    <h3>{{ t("pt.heading") }}</h3>
    <p v-if="!list.length" class="hint">{{ t("pt.none") }}</p>
    <template v-else>
      <p class="hint">
        <b>{{ t("pt.count", { n: list.length }) }}</b> · {{ t("pt.sub") }}
      </p>
      <p v-if="sum.total != null" class="length">⏱️ {{ t("pt.length", { d: duration(sum.total, lang) }) }}</p>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>{{ t("pt.station") }}</th>
            <th>{{ t("pt.time") }}</th>
            <th>{{ t("pt.hints") }}</th>
            <th>{{ t("pt.wrong") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(s, i) in sum.stations" :key="i" :class="{ slow: i === sum.slowest }">
            <td>{{ names[i] ?? i + 1 }}</td>
            <td>
              {{ event.stations[i]?.icon }} {{ event.stations[i]?.title || t("pt.station") + ` ${names[i] ?? i + 1}` }}
              <span v-if="i === sum.slowest" class="tag">🐢 {{ t("pt.slowest") }}</span>
              <div v-if="sum.tooSlow.includes(i)" class="too-slow">💡 {{ t("pt.tooSlow") }}</div>
            </td>
            <td class="num">{{ clock(s.time) }}</td>
            <td class="num">{{ s.hints || "" }}</td>
            <td class="num">{{ s.wrong || "" }}</td>
          </tr>
          <tr v-if="sum.total != null" class="total">
            <td></td>
            <td>{{ t("pt.total") }}</td>
            <td class="num">{{ clock(sum.total) }}</td>
            <td></td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <details>
        <summary>{{ t("pt.list") }}</summary>
        <ul>
          <li v-for="p in list" :key="p.at">
            <span>{{ when(p.at) }} · {{ p.who || t("pt.unnamed") }} · {{ clock(p.total) }}</span>
            <button class="link" :title="t('pt.remove')" @click="remove(p)">✕</button>
          </li>
        </ul>
      </details>
    </template>
  </div>
</template>

<style scoped>
.playtests {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 16px;
}
.length {
  margin: 0;
  font-weight: 700;
}
h3 {
  font-size: 18px;
  margin: 0;
}
.hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}
table {
  border-collapse: collapse;
  width: 100%;
  font-size: 14px;
}
th,
td {
  padding: 6px 10px;
  border-bottom: 1px solid var(--border);
  text-align: start;
}
.num {
  font-variant-numeric: tabular-nums;
}
tr.slow td {
  background: #fdf0d5;
}
tr.total td {
  font-weight: 700;
}
.too-slow {
  font-size: 12px;
  color: var(--muted);
}
.tag {
  font-size: 12px;
  font-weight: 700;
  color: #8a5a00;
  margin-inline-start: 6px;
}
details summary {
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}
ul {
  list-style: none;
  padding: 0;
  margin: 6px 0 0;
  font-size: 14px;
}
li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 0;
}
.link {
  background: none;
  border: 0;
  color: #a33;
  cursor: pointer;
}
</style>
