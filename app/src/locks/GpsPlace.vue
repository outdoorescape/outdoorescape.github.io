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
    <div class="fields">
      <label class="where">
        <span>{{ t("gps.place") }}</span>
        <input type="text" dir="ltr" class="mono" v-model="st[placeKey]" :placeholder="t('gps.placeHint')" />
      </label>
      <label>
        <span>{{ t("gps.radius") }}</span>
        <select v-model.number="st[radiusKey]">
          <option v-for="r in RADII" :key="r" :value="r">{{ t("gps.metres", { r }) }}</option>
        </select>
      </label>
    </div>
    <div class="row">
      <button type="button" :class="{ primary: !point && !mapOpen }" :aria-expanded="mapOpen" @click="mapOpen = !mapOpen">🗺 {{ t(mapOpen ? "map.close" : "map.open") }}</button>
      <button type="button" @click="useHere" :disabled="locating === 'looking'">📍 {{ t("gps.here") }}</button>
      <a v-if="mapUrl" :href="mapUrl" target="_blank" rel="noopener">↗ {{ t("gps.map") }}</a>
      <span v-if="st[placeKey] && !point" class="bad">{{ t("gps.unreadable") }}</span>
      <span v-if="locating" class="note">{{ t(`gps.locating.${locating.split(":")[0]}`, { acc: locating.split(":")[1] }) }}</span>
    </div>
    <MapPick v-if="mapOpen" :point="point" :radius="st[radiusKey]" @pick="picked" />
    <p v-if="st[radiusKey] < 15" class="warn">{{ t("gps.tight") }}</p>
    <label v-if="mode === 'arrive'" class="check">
      <input type="checkbox" v-model="showWay" />
      <span>{{ t("arrive.show") }}</span>
    </label>
    <label v-else class="check">
      <input type="checkbox" v-model="st.hotCold" />
      <span>{{ t("gps.hotCold") }}</span>
    </label>
    <p class="note">{{ t(mode === "arrive" ? "arrive.how" : "gps.how") }}</p>
  </div>
</template>

<style scoped>
.gps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fields {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.fields label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--muted);
}
.where {
  flex: 1;
  min-width: 220px;
}
.mono {
  font-family: ui-monospace, Menlo, monospace;
}
.row {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  font-size: 13px;
}
.note {
  margin: 0;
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
.check {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 14px;
}
</style>
