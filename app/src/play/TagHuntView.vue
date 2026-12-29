<script setup>
// A tag hunt on the phone (tools/taghunt): the signs in the code's order,
// each piece filled in once its tag is touched. Reading the tags is the game
// page's (PlayApp.vue): this shows what's found, and asks for a touch.
import { computed } from "vue";

const props = defineProps({
  hunt: { type: Object, required: true }, // { t, r, m, p, nt, dm }
  found: { type: Object, default: () => ({}) }, // piece k -> its value
  words: { type: Object, required: true },
  canScan: { type: Boolean, default: false }, // Chrome on Android
  listening: { type: Boolean, default: false },
  said: { type: String, default: "" },
  tester: { type: Array, default: null }, // a try-out's tag codes, to pretend to touch
});
const emit = defineEmits(["scan", "pretend"]);

const n = computed(() => props.hunt.m.length);
const got = computed(() => props.hunt.m.filter((_, k) => props.found[k] != null).length);
const done = computed(() => got.value === n.value);
// The studio's preview: no tags, so each sign can be "touched" right here.
const demo = computed(() => Array.isArray(props.hunt.dm));
</script>

<template>
  <div class="hunt">
    <p class="rules">{{ hunt.r }}</p>
    <ol class="row" dir="ltr" :aria-label="words.order">
      <li v-for="(m, k) in hunt.m" :key="k" class="slot" :class="{ got: found[k] != null }">
        <span class="mark" aria-hidden="true">{{ m }}</span>
        <span class="box" :aria-label="found[k] != null ? `${k + 1}. ${m} ${found[k]}` : `${k + 1}. ${m} ?`">{{ found[k] ?? "" }}</span>
        <small class="n" aria-hidden="true">{{ k + 1 }}</small>
      </li>
    </ol>
    <p class="count" role="status">{{ done ? words.all : words.count(got, n) }}</p>
    <template v-if="!done">
      <button v-if="canScan" class="go scan" :class="{ on: listening }" :disabled="listening" @click="emit('scan')">
        {{ listening ? words.listening : words.scan }}
      </button>
      <p v-else-if="!demo" class="how">📶 {{ hunt.nt ? words.howPlaced : words.how }}</p>
      <p v-if="said" class="said">{{ said }}</p>
      <div v-if="demo || tester" class="pretend">
        <span>{{ words.pretend }}</span>
        <button
          v-for="(m, k) in hunt.m" :key="k" class="ghost small" :disabled="found[k] != null || (!demo && !tester?.[k])"
          @click="emit('pretend', k)"
        >📶 {{ m }}</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hunt {
  display: grid;
  gap: 12px;
  margin: 6px 0 12px;
}
.rules {
  margin: 0;
  line-height: 1.5;
}
.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.mark {
  font-size: 30px;
  line-height: 1;
}
.box {
  display: grid;
  place-items: center;
  width: 44px;
  height: 48px;
  border: 2px dashed color-mix(in srgb, currentColor 40%, transparent);
  border-radius: 10px;
  font: 800 26px/1 ui-monospace, Menlo, monospace;
}
.slot.got .box {
  border-style: solid;
  border-color: var(--accent-primary, #b4532a);
  background: color-mix(in srgb, var(--accent-primary, #b4532a) 12%, transparent);
  animation: pop 0.35s ease-out;
}
@keyframes pop {
  50% { transform: scale(1.15); }
}
@media (prefers-reduced-motion: reduce) {
  .slot.got .box { animation: none; }
  .scan.on { animation: none; }
}
.n {
  font-size: 12px;
  opacity: 0.7;
  line-height: 1;
}
.count {
  margin: 0;
  text-align: center;
  font-weight: 700;
}
/* The game page's button looks, here too (its styles stay in its own component). */
button {
  font: inherit;
  cursor: pointer;
}
.go {
  border: 0;
  border-radius: 12px;
  padding: 12px 20px;
  background: var(--accent-primary, #b4532a);
  color: var(--on-accent, #fff);
  font-weight: 700;
}
.go:disabled {
  opacity: 0.75;
  cursor: default;
}
.ghost {
  border: 1.5px solid color-mix(in srgb, var(--ink-muted, #666) 40%, transparent);
  background: transparent;
  color: inherit;
  border-radius: 12px;
  padding: 8px 14px;
}
.small {
  font-size: 14px;
  padding: 6px 12px;
}
.ghost:disabled {
  opacity: 0.45;
}
.scan {
  width: 100%;
}
.scan.on {
  animation: pulse 1.4s ease-in-out infinite;
}
@keyframes pulse {
  50% { opacity: 0.65; }
}
.how {
  margin: 0;
  font-weight: 600;
}
.said {
  margin: 0;
  text-align: center;
  font-weight: 700;
}
.pretend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.9em;
  opacity: 0.85;
}
</style>
