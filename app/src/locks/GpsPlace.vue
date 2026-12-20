<script setup>
// Where a GPS station opens: coordinates (typed, pasted from a maps link,
// or taken from this device's position) and how close the phone must come.
import { computed, ref } from "vue";
import { t } from "../i18n.js";
import { DEFAULT_RADIUS, formatLatLon, parseLatLon, RADII } from "./geo.js";

const props = defineProps({ station: { type: Object, required: true } });
const st = props.station;
if (!st.radius) st.radius = DEFAULT_RADIUS;

const point = computed(() => parseLatLon(st.place));
const mapUrl = computed(() =>
  point.value ? `https://www.openstreetmap.org/?mlat=${point.value.lat}&mlon=${point.value.lon}#map=18/${point.value.lat}/${point.value.lon}` : "",
);
const locating = ref("");
function useHere() {
  if (!navigator.geolocation) return (locating.value = "none");
  locating.value = "looking";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      st.place = formatLatLon({ lat: pos.coords.latitude, lon: pos.coords.longitude });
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
        <input type="text" dir="ltr" class="mono" v-model="st.place" :placeholder="t('gps.placeHint')" />
      </label>
      <label>
        <span>{{ t("gps.radius") }}</span>
        <select v-model.number="st.radius">
          <option v-for="r in RADII" :key="r" :value="r">{{ t("gps.metres", { r }) }}</option>
        </select>
      </label>
    </div>
    <div class="row">
      <button type="button" @click="useHere" :disabled="locating === 'looking'">📍 {{ t("gps.here") }}</button>
      <a v-if="mapUrl" :href="mapUrl" target="_blank" rel="noopener">🗺 {{ t("gps.map") }}</a>
      <span v-if="st.place && !point" class="bad">{{ t("gps.unreadable") }}</span>
      <span v-if="locating" class="note">{{ t(`gps.locating.${locating.split(":")[0]}`, { acc: locating.split(":")[1] }) }}</span>
    </div>
    <label class="check">
      <input type="checkbox" v-model="st.hotCold" />
      <span>{{ t("gps.hotCold") }}</span>
    </label>
    <p class="note">{{ t("gps.how") }}</p>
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
