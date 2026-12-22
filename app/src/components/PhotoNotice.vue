<script setup>
// Beside a place where a photo is added: where it goes, for how long, and the
// privacy policy.
import "../privacy/messages.js";
import { t } from "../i18n.js";
</script>

<template>
  <p class="hint photo-note">🔒 {{ t("privacy.photoNote") }} <a href="privacy.html" target="_blank" rel="noopener">{{ t("privacy.link") }}</a></p>
</template>

<style scoped>
.photo-note {
  font-size: 0.85em;
}
</style>
