<script setup>
// The event as a game on the players' phones: the words the phones show,
// then a link that holds the whole game, or QR codes to stick at the
// stations (and a short link to start).
import { computed, ref, watch } from "vue";
import "./flowMessages.js";
import "./playMessages.js";
import { lang, t } from "../i18n.js";
import { challengeOf, settingsOf } from "./events.js";
import { buildPlay, eventLabels, gameLink, playBase, startLink } from "../play/gamelink.js";

const props = defineProps({ event: { type: Object, required: true } });

// The game keeps one id for good, so links and QR codes made at different
// times work together.
watch(
  () => props.event,
  (ev) => {
    ev.play ||= {};
    ev.play.id ||= Math.random().toString(36).slice(2, 10);
    ev.play.intro ??= "";
    ev.play.finale ??= "";
    ev.play.startCode ??= "";
    ev.play.hintMode ??= "ask";
    ev.play.hintMinutes ??= 5;
  },
  { immediate: true },
);

const names = computed(() => eventLabels(props.event, lang.value));
const nameOf = (type) => challengeOf({ type })?.name[props.event.page?.lang || lang.value] || "";

const link = ref("");
const short = ref("");
// Stations on the phone that a link can't show (their puzzle needs its pages).
const bare = ref([]);
const busy = ref(false);
const copied = ref("");
async function build() {
  busy.value = true;
  try {
    const built = await buildPlay(props.event, { nameOf, settingsOf: settingsOf(props.event) });
    link.value = await gameLink(playBase(), built);
    bare.value = built.bare || [];
    short.value = await startLink(playBase(), built);
  } finally {
    busy.value = false;
  }
}
// Rebuild after edits settle.
let timer;
watch(
  () => JSON.stringify([props.event.stations, props.event.play, props.event.page?.title, props.event.page?.lang, props.event.page?.theme, props.event.name]),
  () => {
    clearTimeout(timer);
    timer = setTimeout(build, 500);
  },
  { immediate: true },
);

async function copy(text, which) {
  await navigator.clipboard.writeText(text);
  copied.value = which;
  setTimeout(() => (copied.value = ""), 1800);
}
const bareText = computed(() => {
  const n = bare.value.map((i) => names.value[i]);
  if (!n.length) return "";
  const list = n.length === 1 ? t("play.bareStation", { n: n[0] }) : t("play.bareStations", { list: n.join(", ") });
  return t("play.bare", { list });
});
const size = computed(() => (link.value.length / 1000).toFixed(1));
</script>

<template>
  <div class="play-panel">
    <h3>📱 {{ t("play.heading") }}</h3>
    <p class="hint">{{ t("play.lead") }}</p>

    <label><span>{{ t("play.intro") }}</span><textarea dir="auto" rows="2" v-model="event.play.intro" :placeholder="event.page?.lead || t('play.introPh')" /></label>

    <div class="stations">
      <div v-for="(st, i) in event.stations" :key="st.id" class="st">
        <span class="no">{{ names[i] }}</span>
        <label>
          <span>{{ st.title || challengeOf(st)?.name[lang] }} · {{ t("play.stationText") }}</span>
          <textarea dir="auto" rows="2" v-model="st.playText" :placeholder="st.teaser || t('play.stationTextPh')" />
        </label>
      </div>
    </div>

    <div class="two">
      <label><span>{{ t("play.finale") }}</span><textarea dir="auto" rows="2" v-model="event.play.finale" :placeholder="t('play.finalePh')" /></label>
      <label>
        <span>{{ t("play.startCode") }}</span>
        <input type="text" dir="auto" v-model="event.play.startCode" :placeholder="t('flow.any')" />
        <small class="hint">{{ t("play.startCodeHint") }}</small>
      </label>
    </div>

    <div class="hint-time">
      <label>
        <span>💡 {{ t("play.hintMode") }}</span>
        <select v-model="event.play.hintMode">
          <option value="ask">{{ t("play.hintMode.ask") }}</option>
          <option value="wait">{{ t("play.hintMode.wait") }}</option>
          <option value="auto">{{ t("play.hintMode.auto") }}</option>
        </select>
      </label>
      <label v-if="event.play.hintMode !== 'ask'" class="minutes">
        <span>{{ t("play.hintMinutes") }}</span>
        <input type="number" min="1" max="60" v-model.number="event.play.hintMinutes" />
      </label>
      <small class="hint">{{ t(`play.hintMode.${event.play.hintMode}.hint`, { m: event.play.hintMinutes }) }}</small>
    </div>

    <div v-if="bareText && event.phonePages !== true" class="bare" role="note">
      <p>📄 {{ bareText }}</p>
      <button @click="event.phonePages = true">🖨 {{ t("play.barePrint") }}</button>
    </div>

    <div class="ways">
      <div class="way">
        <h4>🔗 {{ t("play.oneLink") }}</h4>
        <p class="hint">{{ t("play.oneLinkHint", { kb: size }) }}</p>
        <div class="row">
          <button class="primary" :disabled="busy || !link" @click="copy(link, 'link')">{{ copied === "link" ? t("play.copied") : t("play.copyLink") }}</button>
          <a class="button" :class="{ disabled: !link }" :href="link" target="_blank" rel="noopener">{{ t("play.tryIt") }}</a>
        </div>
      </div>
      <div class="way">
        <h4>📷 {{ t("play.qr") }}</h4>
        <p class="hint">{{ t("play.qrHint") }}</p>
        <div class="row">
          <a class="button primary" :class="{ disabled: !event.stations.length }" :href="`#/event/${event.id}/qr`">🖨 {{ t("play.printQr") }}</a>
          <button :disabled="busy || !short" @click="copy(short, 'short')">{{ copied === "short" ? t("play.copied") : t("play.copyStart") }}</button>
        </div>
      </div>
    </div>
    <p class="hint small">{{ t("play.safety") }}</p>
  </div>
</template>

<style scoped>
.bare {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--warn) 35%, transparent);
  border-radius: 8px;
  background: var(--warn-bg);
  color: var(--warn);
}
.bare p {
  margin: 0;
  flex: 1 1 22em;
}
.play-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: 16px;
}
h3 {
  font-size: 18px;
  margin: 0;
}
h4 {
  font-size: 15px;
  margin: 0 0 4px;
}
.hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}
.small {
  font-size: 12px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--muted);
  margin: 0;
}
textarea {
  min-height: 0;
  resize: vertical;
}
.stations {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.st label {
  flex: 1;
}
.no {
  flex: none;
  margin-top: 18px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
}
.hint-time {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px 16px;
  margin: 10px 0;
}
.hint-time .minutes input {
  width: 5em;
}
.hint-time small {
  flex-basis: 100%;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.ways {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.way {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
}
.button {
  display: inline-block;
  padding: 8px 14px;
  border-radius: 8px;
  background: var(--tint);
  color: var(--rock);
  font-weight: 600;
  text-decoration: none;
}
.button.primary {
  background: var(--copper);
  color: var(--on-accent);
}
.button.disabled {
  opacity: 0.45;
  pointer-events: none;
}
</style>
