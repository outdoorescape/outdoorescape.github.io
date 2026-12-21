<script setup>
// 🔊 next to a text: the phone reads it aloud; tap again to stop.
import { computed } from "vue";
import { canSpeak, say, speaking } from "./speak.js";

const props = defineProps({
  id: { type: String, required: true },
  text: { type: String, default: "" },
  lang: { type: String, default: "he" },
  label: { type: String, default: "" },
});
const on = computed(() => speaking.value === props.id);
</script>

<template>
  <button
    v-if="text && canSpeak(lang)"
    type="button"
    :class="['speak', { on }]"
    :aria-label="label"
    :title="label"
    :aria-pressed="on"
    @click="say(id, text, lang)"
  >
    {{ on ? "⏹" : "🔊" }}
  </button>
</template>

<style scoped>
.speak {
  float: inline-end;
  margin-inline-start: 8px;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
  background: transparent;
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
}
.speak.on {
  background: var(--accent-highlight, #e2b04a);
}
</style>
