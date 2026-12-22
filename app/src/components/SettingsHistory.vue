<script setup>
// Under a tool's settings: Undo, Redo and back to the defaults, for the tool
// on screen. Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) do the same, except while
// typing in a field, where the field's own undo applies.
import { onBeforeUnmount, onMounted } from "vue";
import { Redo2, RotateCcw, Undo2 } from "lucide-vue-next";
import { t } from "../i18n.js";
import { activeSettings as h } from "../composables/useToolSettings.js";
import { toast } from "../composables/toast.js";

function reset() {
  h.value?.reset();
  toast(t("common.resetDone"), { kind: "info", ms: 5000 });
}

function onKey(e) {
  if (!h.value || !(e.ctrlKey || e.metaKey) || e.altKey) return;
  const el = e.target;
  if (el?.closest?.("input, textarea, select, [contenteditable='true']")) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) h.value.undo();
  else if ((k === "z" && e.shiftKey) || k === "y") h.value.redo();
  else return;
  e.preventDefault();
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <span v-if="h" class="history">
    <button class="icon-only" :disabled="!h.canUndo.value" :aria-label="t('common.undoHint')" :title="t('common.undoHint')" @click="h.undo()"><Undo2 :size="16" /></button>
    <button class="icon-only" :disabled="!h.canRedo.value" :aria-label="t('common.redoHint')" :title="t('common.redoHint')" @click="h.redo()"><Redo2 :size="16" /></button>
    <button :title="t('common.resetHint')" @click="reset"><RotateCcw :size="15" aria-hidden="true" />{{ t("common.reset") }}</button>
  </span>
</template>

<style scoped>
.history {
  display: inline-flex;
  gap: 6px;
  flex-wrap: wrap;
}
.history button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
:dir(rtl) .history .icon-only svg {
  transform: scaleX(-1);
}
</style>
