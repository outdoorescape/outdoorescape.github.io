<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { CHALLENGES } from "./challenges.js";
import { lang, LANGS, t } from "./i18n.js";

// Hash routing: studio.html is the hub, studio.html#/<id> opens a challenge.
const route = ref(location.hash.replace(/^#\/?/, ""));
const onHash = () => (route.value = location.hash.replace(/^#\/?/, ""));
window.addEventListener("hashchange", onHash);
onBeforeUnmount(() => window.removeEventListener("hashchange", onHash));

const current = computed(() => CHALLENGES.find((c) => c.id === route.value && c.component) || null);
const ready = CHALLENGES.filter((c) => c.component);
const planned = CHALLENGES.filter((c) => !c.component);
</script>

<template>
  <header class="topbar">
    <a class="brand" href="#/">{{ t("app.title") }}</a>
    <nav>
      <a v-for="c in ready" :key="c.id" :href="`#/${c.id}`" :class="{ active: current?.id === c.id }">
        {{ c.name[lang] }}
      </a>
    </nav>
    <div class="lang">
      <button
        v-for="(info, code) in LANGS"
        :key="code"
        :class="{ active: lang === code }"
        @click="lang = code"
      >{{ info.name }}</button>
    </div>
  </header>

  <component v-if="current" :is="current.component" />

  <main v-else class="hub">
    <h1>{{ t("hub.heading") }}</h1>
    <p class="lead">{{ t("hub.lead") }}</p>

    <section class="cards">
      <a v-for="c in ready" :key="c.id" class="card" :href="`#/${c.id}`">
        <span class="icon">{{ c.icon }}</span>
        <strong>{{ c.name[lang] }}</strong>
        <span>{{ c.desc[lang] }}</span>
      </a>
    </section>

    <h2>{{ t("hub.planned") }}</h2>
    <section class="cards">
      <div v-for="c in planned" :key="c.id" class="card planned">
        <span class="icon">{{ c.icon }}</span>
        <strong>{{ c.name[lang] }}</strong>
        <span>{{ c.desc[lang] }}</span>
        <em>{{ t("hub.soon") }}</em>
      </div>
    </section>
  </main>
</template>

<style scoped>
.topbar {
  height: 52px;
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 18px;
  background: var(--rock);
  color: #fff;
}
.brand {
  font-size: 17px;
  font-weight: 700;
  color: #fff;
  text-decoration: none;
}
nav {
  display: flex;
  gap: 6px;
  flex: 1;
}
nav a {
  color: #e9d8c8;
  text-decoration: none;
  font-weight: 600;
  font-size: 14px;
  padding: 7px 12px;
  border-radius: 6px;
}
nav a.active {
  background: var(--copper);
  color: #fff;
}
.lang {
  display: flex;
  gap: 4px;
}
.lang button {
  background: transparent;
  color: #e9d8c8;
  padding: 5px 10px;
  font-size: 13px;
}
.lang button.active {
  background: #fff2;
  color: #fff;
}

.hub {
  max-width: 1040px;
  margin: 0 auto;
  padding: 36px 24px 60px;
}
.hub h1 {
  font-size: 28px;
}
.hub h2 {
  font-size: 18px;
  margin: 36px 0 12px;
  color: var(--muted);
}
.lead {
  color: var(--muted);
  margin: 8px 0 20px;
  max-width: 640px;
  line-height: 1.5;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
}
.card {
  background: #fffdfb;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--rock);
  text-decoration: none;
  font-size: 14px;
  line-height: 1.45;
}
a.card:hover {
  border-color: var(--copper);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
}
.card strong {
  font-size: 16px;
}
.card .icon {
  font-size: 24px;
  color: var(--copper);
}
.card.planned {
  opacity: 0.7;
}
.card em {
  font-style: normal;
  font-size: 12px;
  color: var(--muted);
}

@media print {
  .topbar {
    display: none;
  }
}
</style>
