<script setup>
// Where toasts (composables/toast.js) appear: the bottom of the screen, read
// out by screen readers as they come.
import { CircleCheck, CircleAlert, Info, X } from "lucide-vue-next";
import { dismiss, toasts } from "../composables/toast.js";
import { t } from "../i18n.js";

const ICONS = { ok: CircleCheck, err: CircleAlert, info: Info };
</script>

<template>
  <div class="toasts" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="x in toasts" :key="x.id" class="toast" :class="x.kind">
        <component :is="ICONS[x.kind] || Info" :size="18" />
        <span class="text">{{ x.text }}</span>
        <button class="ghost small icon-only" :aria-label="t('common.close')" @click="dismiss(x.id)"><X :size="14" /></button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  inset-inline: 0;
  bottom: 20px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(520px, calc(100vw - 24px));
  padding: 8px 8px 8px 14px;
  padding-inline: 14px 8px;
  border-radius: var(--r-lg);
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  box-shadow: var(--shadow-pop);
  font-size: var(--fs-md);
  font-weight: 500;
}
.toast.ok .lucide:first-child {
  color: #6fcf97;
}
.toast.err .lucide:first-child {
  color: #ff8a80;
}
.toast .text {
  flex: 1;
}
.toast button {
  color: inherit;
  border-color: transparent;
}
.toast button:hover:not(:disabled) {
  background: rgb(255 255 255 / 0.12);
}
.toast-enter-active,
.toast-leave-active {
  transition: all var(--t) var(--ease);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}
@media print {
  .toasts {
    display: none;
  }
}
</style>
