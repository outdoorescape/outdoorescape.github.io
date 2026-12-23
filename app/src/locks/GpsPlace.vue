<script setup>
// Where a GPS station opens: coordinates (tapped on a map, typed, pasted from
// a maps link, or taken from this device's position) and how close the phone must come.
// mode "lock": the place that opens what follows (a GPS lock); "arrive":
// the place where the station's own challenge waits for the players.
import { computed, defineAsyncComponent, ref } from "vue";
import { t } from "../i18n.js";
import { DEFAULT_RADIUS, formatLatLon, parseLatLon, RADII } from "./geo.js";

const MapPick = defineAsyncComponent(() => import("./MapPick.vue"));

const props = defineProps({
  station: { type: Object, required: true },
  mode: { type: String, default: "lock" }, // lock | arrive
});
const st = props.station;
const placeKey = props.mode === "arrive" ? "arriveAt" : "place";
const radiusKey = props.mode === "arrive" ? "arriveRadius" : "radius";
if (!st[radiusKey]) st[radiusKey] = DEFAULT_RADIUS;
// Showing the way on the phone: on unless the organisers turn it off.
const showWay = computed({ get: () => st.arriveShow !== false, set: (v) => (st.arriveShow = v) });

const point = computed(() => parseLatLon(st[placeKey]));
const mapUrl = computed(() =>
  point.value ? `https://www.openstreetmap.org/?mlat=${point.value.lat}&mlon=${point.value.lon}#map=18/${point.value.lat}/${point.value.lon}` : "",
);
const mapOpen = ref(false);
function picked(at) {
  st[placeKey] = formatLatLon(at);
  locating.value = "";
}
const locating = ref("");
function useHere() {
  if (!navigator.geolocation) return (locating.value = "none");
  locating.value = "looking";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      st[placeKey] = formatLatLon({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      locating.value = pos.coords.accuracy > 20 ? `rough:${Math.round(pos.coords.accuracy)}` : "";
    },
    (err) => (locating.value = err.code === 1 ? "denied" : "error"),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
  );
}
</script>

<template>
  <div class="gps">
    <!-- One row: the place, how close, ways to set it, and the options. -->
    <div class="line">
      <input
        type="text" dir="ltr" class="mono where" v-model="st[placeKey]"
        :placeholder="t('gps.placeHint')" :aria-label="t('gps.place')" :title="t('gps.place')"
      />
      <select v-model.number="st[radiusKey]" :aria-label="t('gps.radius')" :title="t('gps.radius')">
        <option v-for="r in RADII" :key="r" :value="r">{{ t("gps.metres", { r }) }}</option>
      </select>
      <button type="button" class="small" :class="{ primary: !point && !mapOpen }" :aria-expanded="mapOpen" @click="mapOpen = !mapOpen">🗺 {{ t(mapOpen ? "map.close" : "map.open") }}</button>
      <button type="button" class="small" @click="useHere" :disabled="locating === 'looking'">📍 {{ t("gps.here") }}</button>
      <a v-if="mapUrl" :href="mapUrl" target="_blank" rel="noopener" :title="t('gps.map')">↗</a>
      <label v-if="mode === 'arrive'" class="opt-chip" :data-tip="t('arrive.show')">
        <input type="checkbox" v-model="showWay" /> 🧭 {{ t("arrive.showShort") }}
      </label>
      <label v-else class="opt-chip" :data-tip="t('gps.hotCold')">
        <input type="checkbox" v-model="st.hotCold" /> 🔥 {{ t("gps.hotColdShort") }}
      </label>
      <span class="tip-i" tabindex="0" role="note" :data-tip="t(mode === 'arrive' ? 'arrive.how' : 'gps.how')" :aria-label="t(mode === 'arrive' ? 'arrive.how' : 'gps.how')">i</span>
    </div>
    <p v-if="(st[placeKey] && !point) || locating" class="status">
      <span v-if="st[placeKey] && !point" class="bad">{{ t("gps.unreadable") }}</span>
      <span v-if="locating" class="note">{{ t(`gps.locating.${locating.split(":")[0]}`, { acc: locating.split(":")[1] }) }}</span>
    </p>
    <MapPick v-if="mapOpen" :point="point" :radius="st[radiusKey]" @pick="picked" />
    <p v-if="st[radiusKey] < 15" class="warn">{{ t("gps.tight") }}</p>
  </div>
</template>

<style scoped>
.gps {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0;
}
.line {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  font-size: 13px;
}
.line .where {
  flex: 1 1 190px;
  width: auto;
  min-width: 150px;
}
.line select {
  width: auto;
  flex: none;
}
.mono {
  font-family: ui-monospace, Menlo, monospace;
}
.status {
  display: flex;
  gap: 12px;
  margin: 0;
}
.note {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.5;
}
.warn {
  margin: 0;
  font-size: 13px;
  color: var(--warn, #a15c00);
}
.bad {
  color: var(--err);
  font-size: 12px;
}
</style>
