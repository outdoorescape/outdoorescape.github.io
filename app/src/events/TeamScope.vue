<script setup>
// One team's cards inside a print of all the teams: its colour and mark on
// every card, and the cards numbered through that team's own game.
import { provide, shallowReactive } from "vue";
import { t } from "../i18n.js";

const props = defineProps({ event: { type: Object, required: true } });
provide("teamMark", props.event.team || null);
provide("gameCards", {
  role: "puzzle",
  get name() {
    return props.event.page?.title?.trim() || props.event.name || "";
  },
  sheets: shallowReactive([]),
  cardWord: (k, n) => t("ev.tagCard", { k, n }),
});
</script>

<template>
  <slot />
</template>
