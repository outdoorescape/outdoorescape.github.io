<script setup>
// A lock on screen: number or letter wheels to turn, a directional lock to
// push, buttons to press, or a key. v-model is the code as dialled (a
// string; directions as ↑→↓←). `open` lifts the shackle. `readonly` just
// shows a code dialled in (for the organisers).
import { computed, ref, watch } from "vue";
import { ARROWS, DEFAULT_LENGTH, symbols } from "./locks.js";

const props = defineProps({
  type: { type: String, default: "digits" },
  length: { type: [Number, String], default: "" },
  modelValue: { type: String, default: "" },
  open: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  size: { type: Number, default: 1 }, // scale
});
const emit = defineEmits(["update:modelValue"]);
// For screen readers, in the page's language (the phone game has no studio dictionary).
const wheelName = (i) => `${({ he: "גלגל", es: "Rueda" })[document.documentElement.lang] ?? "Wheel"} ${i + 1}`;

const DIGITS = "0123456789".split("");
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const alphabet = computed(() => (props.type === "letters" ? LETTERS : DIGITS));
const count = computed(() => parseInt(props.length, 10) || DEFAULT_LENGTH[props.type] || 4);

// Wheels: each shows one symbol; the code is the symbols side by side.
const wheels = computed(() => {
  const now = symbols(props.modelValue, props.type);
  return Array.from({ length: count.value }, (_, i) => {
    const at = alphabet.value.indexOf(now[i]);
    return at < 0 ? 0 : at;
  });
});
function turn(i, by) {
  if (props.readonly) return;
  const n = alphabet.value.length;
  const w = [...wheels.value];
  w[i] = (w[i] + by + n) % n;
  emit("update:modelValue", w.map((x) => alphabet.value[x]).join(""));
}
const sym = (i, off) => {
  const n = alphabet.value.length;
  return alphabet.value[(wheels.value[i] + off + n) % n];
};
// Turning by dragging or the mouse wheel, as on a real lock.
let drag = null;
function down(i, e) {
  if (props.readonly) return;
  drag = { i, y: e.clientY };
  e.target.setPointerCapture?.(e.pointerId);
}
function move(e) {
  if (!drag) return;
  const step = 22 * props.size;
  const dy = e.clientY - drag.y;
  if (Math.abs(dy) >= step) {
    turn(drag.i, dy > 0 ? -1 : 1);
    drag.y = e.clientY;
  }
}
const up = () => (drag = null);
function wheel(i, e) {
  if (props.readonly) return;
  e.preventDefault();
  turn(i, e.deltaY > 0 ? 1 : -1);
}

// Directional lock: a sequence of moves; the shackle resets it.
const moves = computed(() => symbols(props.modelValue, "directions").filter((c) => ARROWS.includes(c)));
function push(arrow) {
  if (!props.readonly) emit("update:modelValue", moves.value.join("") + arrow);
}
// Push-button lock: digits pressed in order.
const pressed = computed(() => symbols(props.modelValue, "keypad"));
function press(d) {
  if (props.readonly || pressed.value.includes(d)) return;
  emit("update:modelValue", pressed.value.join("") + d);
}
function clear() {
  if (!props.readonly) emit("update:modelValue", "");
}

// A short shake when told the code was wrong (the parent bumps `shake`).
const shaking = ref(false);
defineExpose({
  shake() {
    shaking.value = false;
    requestAnimationFrame(() => (shaking.value = true));
    setTimeout(() => (shaking.value = false), 500);
  },
});
watch(
  () => props.type,
  () => (drag = null),
);
</script>

<template>
  <div
    v-if="type !== 'none'"
    class="lock"
    :class="[type, { open, readonly, shaking }]"
    :style="{ fontSize: `${16 * size}px` }"
    dir="ltr"
  >
    <svg class="shackle" viewBox="0 0 100 60" aria-hidden="true">
      <path d="M22 60 V34 a28 28 0 0 1 56 0 V60" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" />
    </svg>
    <div class="body">
      <template v-if="type === 'digits' || type === 'letters'">
        <div class="wheels">
          <div
            v-for="(_, i) in wheels"
            :key="i"
            class="wheel"
            :tabindex="readonly ? null : 0"
            role="spinbutton"
            :aria-label="wheelName(i)"
            :aria-valuetext="sym(i, 0)"
            :aria-readonly="readonly || null"
            @keydown.up.prevent="!readonly && turn(i, -1)"
            @keydown.down.prevent="!readonly && turn(i, 1)"
            @pointerdown="down(i, $event)"
            @pointermove="move"
            @pointerup="up"
            @pointercancel="up"
            @wheel="wheel(i, $event)"
          >
            <button v-if="!readonly" class="nudge" tabindex="-1" @click="turn(i, -1)" aria-label="up">▲</button>
            <span class="ghost">{{ sym(i, -1) }}</span>
            <span class="now">{{ sym(i, 0) }}</span>
            <span class="ghost">{{ sym(i, 1) }}</span>
            <button v-if="!readonly" class="nudge" tabindex="-1" @click="turn(i, 1)" aria-label="down">▼</button>
          </div>
        </div>
      </template>

      <template v-else-if="type === 'directions'">
        <div class="trail">
          <span v-for="(m, i) in moves" :key="i">{{ m }}</span>
          <span v-if="!moves.length" class="empty">·</span>
        </div>
        <div class="pad">
          <button class="u" :disabled="readonly" @click="push('↑')" aria-label="up">↑</button>
          <button class="l" :disabled="readonly" @click="push('←')" aria-label="left">←</button>
          <span class="hub" />
          <button class="r" :disabled="readonly" @click="push('→')" aria-label="right">→</button>
          <button class="d" :disabled="readonly" @click="push('↓')" aria-label="down">↓</button>
        </div>
        <button v-if="!readonly" class="reset" @click="clear">⟲</button>
      </template>

      <template v-else-if="type === 'keypad'">
        <div class="keys">
          <button v-for="d in ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']" :key="d" :class="{ on: pressed.includes(d) }" :disabled="readonly" @click="press(d)">
            {{ d }}<small v-if="pressed.includes(d)">{{ pressed.indexOf(d) + 1 }}</small>
          </button>
        </div>
        <button v-if="!readonly" class="reset" @click="clear">C</button>
      </template>

      <template v-else-if="type === 'key'">
        <div class="keyhole" aria-hidden="true" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.lock {
  --metal: #b9a170;
  --metal-dark: #8a7448;
  --steel: #9aa3ab;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  user-select: none;
  touch-action: none;
  color: var(--steel);
}
.shackle {
  width: 6em;
  height: 3.6em;
  margin-bottom: -0.6em;
  transition: transform 0.45s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.open .shackle {
  transform: translateY(-1.1em);
}
.body {
  position: relative;
  min-width: 8em;
  padding: 0.9em 1em;
  border-radius: 0.9em;
  background: linear-gradient(160deg, var(--metal), var(--metal-dark));
  box-shadow: inset 0 0.15em 0 rgba(255, 255, 255, 0.35), 0 0.3em 0.8em rgba(0, 0, 0, 0.25);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
}
.shaking .body {
  animation: shake 0.45s;
}
@keyframes shake {
  20%, 60% { transform: translateX(-0.4em); }
  40%, 80% { transform: translateX(0.4em); }
}
.wheels {
  display: flex;
  gap: 0.3em;
  padding: 0.2em 0.35em;
  background: #2b2620;
  border-radius: 0.4em;
}
.wheel:focus-visible {
  outline: 3px solid var(--accent-primary, #c4532b);
  outline-offset: 2px;
}
.wheel {
  width: 1.9em;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: linear-gradient(#d8d2c4, #fbf8f1 40%, #fbf8f1 60%, #d8d2c4);
  border-radius: 0.25em;
  cursor: ns-resize;
  line-height: 1.15;
  font-family: ui-monospace, "Cascadia Mono", Menlo, monospace;
  font-weight: 700;
  color: #222;
}
.readonly .wheel {
  cursor: default;
}
.wheel .now {
  font-size: 1.45em;
  width: 100%;
  text-align: center;
  border-block: 0.08em solid #b23;
}
.wheel .ghost {
  font-size: 0.85em;
  opacity: 0.35;
}
.nudge {
  border: 0;
  background: none;
  padding: 0;
  font-size: 0.55em;
  color: #555;
  cursor: pointer;
  line-height: 1.6;
}
.trail {
  min-height: 1.6em;
  min-width: 6em;
  max-width: 11em;
  padding: 0.1em 0.5em;
  border-radius: 0.4em;
  background: #2b2620;
  color: #f4d58d;
  font-size: 1.1em;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.15em;
}
.trail .empty {
  opacity: 0.4;
}
.pad {
  display: grid;
  grid-template-columns: repeat(3, 1.9em);
  grid-template-rows: repeat(3, 1.9em);
  gap: 0.2em;
}
.pad button,
.keys button,
.reset {
  border: 0;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #f3f1ec, #b9b3a6);
  box-shadow: 0 0.12em 0 #6d6656;
  font-weight: 700;
  font-size: 1em;
  color: #2b2620;
  cursor: pointer;
  padding: 0;
}
.pad button:active:not(:disabled),
.keys button:active:not(:disabled) {
  transform: translateY(0.1em);
  box-shadow: none;
}
.pad .u { grid-area: 1 / 2; }
.pad .l { grid-area: 2 / 1; }
.pad .hub { grid-area: 2 / 2; border-radius: 50%; background: #6d6656; }
.pad .r { grid-area: 2 / 3; }
.pad .d { grid-area: 3 / 2; }
.keys {
  display: grid;
  grid-template-columns: repeat(2, 2em);
  gap: 0.3em;
}
.keys button {
  height: 2em;
  position: relative;
}
.keys button.on {
  background: radial-gradient(circle at 35% 30%, #d6e8d6, #7fa77f);
  box-shadow: inset 0 0.1em 0.2em rgba(0, 0, 0, 0.35);
}
.keys small {
  position: absolute;
  top: -0.3em;
  right: -0.3em;
  font-size: 0.6em;
  background: #2b2620;
  color: #fff;
  border-radius: 50%;
  width: 1.4em;
  height: 1.4em;
  line-height: 1.4em;
}
.reset {
  border-radius: 0.4em;
  width: 2.4em;
  height: 1.5em;
  font-size: 0.85em;
}
.readonly button {
  cursor: default;
}
.keyhole {
  width: 1.2em;
  height: 2.2em;
  background: radial-gradient(circle at 50% 30%, #2b2620 0.42em, transparent 0.45em),
    linear-gradient(#2b2620, #2b2620) 50% 70% / 0.35em 1.1em no-repeat;
  margin: 0.4em 2em;
}
</style>
