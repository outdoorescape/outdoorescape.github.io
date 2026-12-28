<script setup>
// One leg's card for the players: title, compass rose, bearing, distance,
// the destination's coordinates (maybe with hidden digits) and notes.
import { computed } from "vue";
import "./messages.js";
import CompassRose from "./CompassRose.vue";
import { tIn } from "../../i18n.js";
import { compassPoint, formatLatLon, maskDigits, stepsFor } from "./geo.js";

const props = defineProps({
  leg: { type: Object, required: true },
  w: { type: Number, required: true }, // mm
  h: { type: Number, required: true }, // mm
  pt: { type: Number, required: true }, // base font size
  opts: { type: Object, required: true },
  code: { type: String, default: "he" },
});

const T = (key, params) => tIn(props.code, key, params);
const wide = computed(() => props.w > props.h * 1.15);
const bearing = computed(() => (props.opts.bearingKind === "magnetic" ? props.leg.magnetic : props.leg.bearing));
const roseSize = computed(() => (wide.value ? Math.min(props.h * 0.78, props.w * 0.45) : Math.min(props.w * 0.76, props.h * 0.44)));
const labels = computed(() => ({ N: T("route.sheet.N"), E: T("route.sheet.E"), S: T("route.sheet.S"), W: T("route.sheet.W") }));

const masked = computed(() => {
  if (!props.opts.showCoords || !props.leg.b) return null;
  const text = formatLatLon(props.leg.b, props.opts.coordFormat);
  return maskDigits(text, props.opts.chain ? props.leg.hidden : []);
});

// Degrees-and-minutes are long: latitude and longitude go on two lines.
const lineBreak = computed(() => {
  if (!masked.value || props.opts.coordFormat !== "dm") return -1;
  const parts = masked.value.parts;
  return parts.findIndex((p, i) => p.ch === " " && /[EW]/.test(parts[i + 1]?.ch || ""));
});

const pacing = computed(() => [10, 50, 100].map((m) => ({ m, n: stepsFor(m, props.opts.stepCm) })));
const title = computed(() => props.opts.title || T("route.sheet.title"));
</script>

<template>
  <div class="card" :class="{ wide }" :style="{ width: `${w}mm`, height: `${h}mm`, fontSize: `${pt}pt` }">
    <div class="head">
      <div class="kicker">{{ title }} · {{ T("route.sheet.leg", { n: leg.n }) }}</div>
      <div class="names" v-if="leg.from || leg.to">
        <span>{{ leg.from }}</span>
        <span v-if="leg.from && leg.to" class="arrow">{{ T("route.sheet.arrow") }}</span>
        <span>{{ leg.to }}</span>
      </div>
    </div>

    <div class="main">
      <CompassRose v-if="opts.showRose" :size="roseSize" :bearing="bearing" :labels="labels" />

      <div class="facts">
        <div v-if="opts.showBearing" class="fact">
          <div class="label">{{ T("route.sheet.bearing") }}
            <span class="small">({{ T(opts.bearingKind === "magnetic" ? "route.sheet.magnetic" : "route.sheet.true") }})</span>
          </div>
          <div class="big"><bdi>{{ Math.round(bearing) % 360 }}°</bdi></div>
          <div class="point">{{ compassPoint(bearing, code) }}<template v-if="code === 'he' || (code === 'es' && compassPoint(bearing, code) !== compassPoint(bearing, 'en'))"> · <bdi>{{ compassPoint(bearing, "en") }}</bdi></template></div>
        </div>

        <div v-if="opts.showDistance || opts.showSteps" class="fact">
          <div class="label">{{ T("route.sheet.distance") }}</div>
          <div class="big" v-if="opts.showSteps">{{ T("route.sheet.steps", { n: leg.steps }) }}</div>
          <div :class="opts.showSteps ? 'point' : 'big'" v-if="opts.showDistance">{{ T("route.sheet.metres", { m: Math.round(leg.distance) }) }}</div>
        </div>

        <div v-if="masked" class="fact">
          <div class="label">{{ T("route.sheet.coords") }}</div>
          <div class="coords"><template v-for="(p, i) in masked.parts" :key="i"><span v-if="p.letter" class="slot">{{ p.letter }}</span><br v-else-if="i === lineBreak" /><template v-else>{{ p.ch }}</template></template></div>
          <ul v-if="masked.letters.length" class="legend">
            <li v-for="l in masked.letters" :key="l.letter">
              <bdi class="slot">{{ l.letter }}</bdi> = {{ leg.clues[l.ordinal] || "________" }}
            </li>
          </ul>
        </div>
      </div>
    </div>

    <p v-if="leg.notes" class="notes">{{ leg.notes }}</p>

    <div v-if="opts.showPacing && opts.showSteps" class="pacing">
      <span class="small">{{ T("route.sheet.pacing", { cm: opts.stepCm }) }}:</span>
      <span v-for="p in pacing" :key="p.m" class="pace">{{ T("route.sheet.pacingRow", p) }}</span>
    </div>
  </div>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  font-family: "Heebo", Arial, sans-serif;
  overflow: hidden;
}
.head {
  border-bottom: 1pt solid #222;
  padding-bottom: 0.3em;
}
.kicker {
  font-size: 0.75em;
  color: #555;
  letter-spacing: 0.02em;
}
.names {
  font-family: "Heebo", Arial, sans-serif;
  font-weight: 700;
  font-size: 1.35em;
  line-height: 1.2;
}
.arrow {
  margin: 0 0.35em;
}
.main {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7em;
  flex: 1;
  min-height: 0;
}
.card.wide .main {
  flex-direction: row;
  align-items: center;
  gap: 1.2em;
}
.facts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5em 1.6em;
  text-align: center;
}
.card.wide .facts {
  flex-direction: column;
  text-align: start;
  flex: 1;
}
.label {
  font-size: 0.78em;
  color: #444;
}
.small {
  font-size: 0.85em;
  color: #666;
}
.big {
  font-size: 1.9em;
  font-weight: 700;
  line-height: 1.1;
}
.point {
  font-size: 1em;
  font-weight: 600;
}
.coords {
  direction: ltr;
  unicode-bidi: isolate;
  font-family: "Courier New", monospace;
  font-weight: 700;
  font-size: 1.15em;
  white-space: nowrap;
}
.slot {
  display: inline-block;
  min-width: 1.1em;
  padding: 0 0.1em;
  margin: 0 0.05em;
  border: 1pt solid #111;
  border-radius: 1.5pt;
  text-align: center;
  font-family: "Heebo", Arial, sans-serif;
  line-height: 1.15;
}
.legend {
  list-style: none;
  margin: 0.3em 0 0;
  padding: 0;
  font-size: 0.85em;
  line-height: 1.6;
}
.notes {
  margin: 0;
  font-size: 0.95em;
  line-height: 1.35;
}
.pacing {
  font-size: 0.8em;
  display: flex;
  flex-wrap: wrap;
  gap: 0.2em 0.9em;
  border-top: 0.5pt solid #999;
  padding-top: 0.3em;
}
.pace {
  font-weight: 600;
  unicode-bidi: isolate;
}
</style>
