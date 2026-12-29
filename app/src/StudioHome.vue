<script setup>
// The studio's front page: three ways to start (a quick game, an example, a
// game of your own), then every challenge, each with a picture of its
// printed page, behind one bar of search and filters.
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { ArrowLeft, ArrowRight, ChevronDown, Search, SlidersHorizontal, Smartphone, Sparkles, X, Zap, Puzzle } from "lucide-vue-next";
import { CHALLENGES } from "./challenges.js";
import { FILTERS, SORTS, counts, emptyFilter, filterList, isFiltered, readFilter, sortList } from "./challengeFilter.js";
import { lang, t } from "./i18n.js";
import { SITE as GAMES_SITE } from "./publish/github.js";
import { buildInfo } from "./build.js";
import "./privacy/messages.js";

const build = computed(() => buildInfo(lang.value));
const Arrow = computed(() => (lang.value === "he" ? ArrowLeft : ArrowRight));
const ready = CHALLENGES.filter((c) => c.component);
const planned = CHALLENGES.filter((c) => !c.component);

// The filters and order, remembered between visits.
const FILTER_KEY = "outdoorescape.hub.filter";
const SORT_KEY = "outdoorescape.hub.sort";
const filter = reactive(emptyFilter());
try {
  Object.assign(filter, readFilter(JSON.parse(localStorage.getItem(FILTER_KEY))));
} catch {
  // start unfiltered
}
const sort = ref(SORTS.includes(localStorage.getItem(SORT_KEY)) ? localStorage.getItem(SORT_KEY) : "studio");
watch(filter, () => localStorage.setItem(FILTER_KEY, JSON.stringify(filter)), { deep: true });
watch(sort, (v) => localStorage.setItem(SORT_KEY, v));
const shown = computed(() => sortList(filterList(ready, filter), sort.value, lang.value));
const optionCounts = computed(() => counts(ready, filter));
const filtered = computed(() => isFiltered(filter));
const clearFilter = () => Object.assign(filter, emptyFilter());
const toggle = (key, v) => {
  const list = filter[key];
  filter[key] = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
};
// The chosen values, as chips that can be taken off one by one.
const chosen = computed(() => Object.keys(FILTERS).flatMap((key) => filter[key].map((v) => ({ key, v }))));

// One filter menu open at a time; a click outside closes it.
const openMenu = ref("");
const bar = ref(null);
const onDoc = (e) => {
  // By the tap's path: what was tapped may already be redrawn, and gone.
  if (openMenu.value && bar.value && !e.composedPath().includes(bar.value)) openMenu.value = "";
};
const onKey = (e) => {
  if (e.key === "Escape") openMenu.value = "";
};
document.addEventListener("click", onDoc);
document.addEventListener("keydown", onKey);
onBeforeUnmount(() => {
  document.removeEventListener("click", onDoc);
  document.removeEventListener("keydown", onKey);
});

// A picture of each challenge's printed page (scripts/thumbs.mjs); the icon
// stands in where there is none.
const noThumb = reactive(Object.fromEntries(CHALLENGES.filter((c) => c.thumb === false).map((c) => [c.id, true])));
// The languages with pictures (scripts/thumbs.mjs makes them); any other shows English's.
const THUMB_LANGS = ["he", "en", "es"];
const thumbOf = (id) => `./thumbs/${THUMB_LANGS.includes(lang.value) ? lang.value : "en"}/${id}.webp`;

const STARTS = [
  { id: "quick", href: "#/events/quick", icon: Zap },
  { id: "example", href: "#/events/examples", icon: Sparkles },
  { id: "own", href: "#/events", icon: Puzzle },
];
</script>

<template>
  <main class="hub">
    <section class="start">
      <h1>{{ t("hub.start.heading") }}</h1>
      <p class="lead">{{ t("hub.start.lead") }}</p>
      <div class="ways">
        <a v-for="(w, i) in STARTS" :key="w.id" :href="w.href" class="way" :class="{ main: i === 0 }">
          <span class="way-icon"><component :is="w.icon" :size="22" /></span>
          <strong>{{ t(`hub.start.${w.id}`) }}</strong>
          <span class="way-text">{{ t(`hub.start.${w.id}.text`) }}</span>
          <span class="way-go">{{ t(`hub.start.${w.id}.go`) }} <component :is="Arrow" :size="16" /></span>
        </a>
      </div>
    </section>

    <section class="all" aria-labelledby="all-heading">
      <div class="all-head">
        <h2 id="all-heading">{{ t("hub.heading") }}</h2>
        <p class="lead small">{{ t("hub.lead") }}</p>
      </div>

      <div class="bar" ref="bar">
        <label class="search">
          <Search :size="16" aria-hidden="true" />
          <input v-model="filter.q" type="search" :placeholder="t('hub.f.search')" :aria-label="t('hub.f.search')" />
        </label>
        <div v-for="(values, key) in FILTERS" :key="key" class="fmenu">
          <button
            class="chip"
            :class="{ on: filter[key].length }"
            :aria-expanded="openMenu === key"
            @click="openMenu = openMenu === key ? '' : key"
          >
            {{ t(`hub.f.${key}`) }}<span v-if="filter[key].length" class="n">{{ filter[key].length }}</span>
            <ChevronDown :size="14" />
          </button>
          <div v-if="openMenu === key" class="pop" role="group" :aria-label="t(`hub.f.${key}`)">
            <label v-for="v in values" :key="v" class="opt" :class="{ off: !optionCounts[key][v] && !filter[key].includes(v) }">
              <input type="checkbox" :checked="filter[key].includes(v)" :disabled="!optionCounts[key][v] && !filter[key].includes(v)" @change="toggle(key, v)" />
              <span>{{ t(`hub.f.${key}.${v}`) }}</span>
              <span class="n">{{ optionCounts[key][v] }}</span>
            </label>
          </div>
        </div>
        <label class="sort">
          <SlidersHorizontal :size="15" aria-hidden="true" />
          <select v-model="sort" :aria-label="t('hub.f.sort')">
            <option v-for="o in SORTS" :key="o" :value="o">{{ t(`hub.f.sort.${o}`) }}</option>
          </select>
        </label>
      </div>
      <p class="count">
        {{ t("hub.f.count", { n: shown.length, of: ready.length }) }}
        <button v-for="c in chosen" :key="c.key + c.v" class="chip on small-chip" @click="toggle(c.key, c.v)" :aria-label="t('hub.f.remove', { name: t(`hub.f.${c.key}.${c.v}`) })">
          {{ t(`hub.f.${c.key}.${c.v}`) }} <X :size="12" />
        </button>
        <button v-if="filtered" class="link" @click="clearFilter">{{ t("hub.f.clear") }}</button>
      </p>

      <div class="cards">
        <a v-for="c in shown" :key="c.id" class="card" :href="`#/${c.id}`">
          <span class="thumb" :class="{ empty: noThumb[c.id] }">
            <img v-if="!noThumb[c.id]" :src="thumbOf(c.id)" alt="" loading="lazy" @error="noThumb[c.id] = true" />
            <span class="badge" aria-hidden="true">{{ c.icon }}</span>
            <span v-if="c.phone" class="phone-mark" :title="t('hub.phone')"><Smartphone :size="15" aria-hidden="true" /><span class="sr-only">{{ t("hub.phone") }}</span></span>
          </span>
          <span class="card-body">
            <span class="kinds">{{ c.kind.map((k) => t(`hub.f.kind.${k}`)).join(" · ") }}</span>
            <strong>{{ c.name[lang] }}</strong>
            <span class="desc">{{ c.desc[lang] }}</span>
            <span class="tags">
              <span class="tag level" :class="`l${c.level}`">{{ t(`hub.f.level.${c.level}`) }}</span>
              <span v-for="g in c.gives" :key="g" class="tag">{{ t(`hub.f.gives.${g}`) }}</span>
              <span v-if="c.prep !== 'print'" class="tag prep">{{ t(`hub.f.prep.${c.prep}`) }}</span>
            </span>
          </span>
        </a>
      </div>
      <p v-if="!shown.length" class="none">{{ t("hub.f.none") }} <button class="link" @click="clearFilter">{{ t("hub.f.clear") }}</button></p>
    </section>

    <template v-if="planned.length">
      <h2 class="planned-h">{{ t("hub.planned") }}</h2>
      <div class="cards">
        <div v-for="c in planned" :key="c.id" class="card planned">
          <span class="card-body">
            <strong>{{ c.icon }} {{ c.name[lang] }}</strong>
            <span class="desc">{{ c.desc[lang] }}</span>
            <em>{{ t("hub.soon") }}</em>
          </span>
        </div>
      </div>
    </template>

    <footer class="hub-links">
      <a href="./index.html">{{ t("nav.home") }}</a>
      <a :href="GAMES_SITE" target="_blank" rel="noopener">{{ t("nav.gallery") }}</a>
      <a href="./privacy.html">{{ t("privacy.link") }}</a>
      <span v-if="build.label || build.sha" class="build">
        {{ build.label }}<template v-if="build.label && build.sha"> · </template>
        <a v-if="build.url" :href="build.url" target="_blank" rel="noopener" class="sha">{{ build.sha }}</a>
      </span>
    </footer>
  </main>
</template>

<style scoped>
.hub {
  max-width: 1120px;
  margin: 0 auto;
  padding: var(--sp-10) var(--sp-6) var(--sp-12);
}
h1 {
  font-size: var(--fs-4xl);
  font-weight: 800;
}
.lead {
  color: var(--muted);
  margin-top: var(--sp-2);
  max-width: 640px;
  font-size: var(--fs-lg);
}
.lead.small {
  font-size: var(--fs-md);
  margin-top: var(--sp-1);
}

/* Three ways to start. */
.ways {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--sp-4);
  margin-top: var(--sp-6);
}
.way {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  padding: var(--sp-5);
  border-radius: var(--r-xl);
  background: var(--bg-card);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  color: var(--rock);
  text-decoration: none;
  transition:
    transform var(--t) var(--ease),
    box-shadow var(--t) var(--ease),
    border-color var(--t) var(--ease);
}
.way:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, var(--accent-primary) 45%, var(--border));
  box-shadow: var(--shadow-pop);
}
.way.main {
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  border-color: transparent;
  background-image: radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--accent-primary) 45%, transparent), transparent 60%);
}
.way strong {
  font-family: "Rubik", "Heebo", sans-serif;
  font-size: var(--fs-xl);
}
.way-text {
  font-size: var(--fs-md);
  color: var(--muted);
  flex: 1;
}
.way.main .way-text {
  color: color-mix(in srgb, var(--ink-inverse) 75%, transparent);
}
.way-icon {
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--r-lg);
  background: var(--tint);
  color: var(--accent-primary);
}
.way-icon .lucide {
  margin: 0;
}
.way.main .way-icon {
  background: var(--accent-primary);
  color: var(--on-accent);
}
.way-go {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  color: var(--accent-primary);
  font-size: var(--fs-md);
}
.way.main .way-go {
  color: var(--accent-highlight);
}

/* Every challenge. */
.all {
  margin-top: var(--sp-12);
}
.all-head h2 {
  font-size: var(--fs-3xl);
}
.bar {
  position: sticky;
  top: var(--bar-h, 52px);
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  margin-top: var(--sp-5);
  padding: var(--sp-3) 0;
  background: var(--sand);
}
.search {
  flex: 1 1 260px;
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  margin: 0;
  padding: 0 var(--sp-3);
  border: 1px solid var(--border);
  border-radius: var(--r-pill);
  background: var(--bg-field);
  color: var(--muted);
  transition:
    border-color var(--t-fast) var(--ease),
    box-shadow var(--t-fast) var(--ease);
}
.search:focus-within {
  border-color: var(--accent-primary);
  box-shadow: var(--ring);
}
.search input {
  border: 0;
  background: none;
  box-shadow: none !important;
  padding: 9px 0;
  min-width: 0;
}
.fmenu {
  position: relative;
}
.fmenu > .chip {
  font-weight: 600;
}
.fmenu > .chip .n {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  background: rgb(255 255 255 / 0.25);
  opacity: 1;
}
.pop {
  position: absolute;
  top: calc(100% + 6px);
  inset-inline-start: 0;
  z-index: 20;
  min-width: 230px;
  padding: var(--sp-2);
  border-radius: var(--r-lg);
  background: var(--bg-card);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-pop);
  display: flex;
  flex-direction: column;
}
.opt {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  margin: 0;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  font-weight: 500;
  font-size: var(--fs-md);
  cursor: pointer;
}
.opt:hover {
  background: var(--tint);
}
.opt span:nth-child(2) {
  flex: 1;
}
.opt .n {
  font-size: var(--fs-xs);
  color: var(--muted);
}
.opt.off {
  opacity: 0.45;
  cursor: default;
}
.sort {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--muted);
}
.sort select {
  width: auto;
  border-radius: var(--r-pill);
  padding: 6px 10px;
}
.count {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-sm);
  color: var(--muted);
  min-height: 30px;
}
.small-chip {
  padding: 2px 10px;
  font-size: var(--fs-xs);
}
.link {
  background: none;
  border: 0;
  padding: 0 4px;
  color: var(--accent-primary);
  text-decoration: underline;
  font-size: inherit;
  font-weight: 600;
}
.link:hover:not(:disabled) {
  background: none;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--sp-4);
  margin-top: var(--sp-3);
}
.card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-card);
  color: var(--rock);
  text-decoration: none;
  transition:
    transform var(--t) var(--ease),
    box-shadow var(--t) var(--ease),
    border-color var(--t) var(--ease);
}
a.card:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, var(--accent-primary) 45%, var(--border));
  box-shadow: var(--shadow-pop);
}
.thumb {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 120%, color-mix(in srgb, var(--accent-primary) 14%, transparent), transparent 70%),
    var(--tint);
  border-bottom: 1px solid var(--border);
}
.thumb img {
  height: 88%;
  width: auto;
  max-width: 88%;
  object-fit: contain;
  margin-top: 8%;
  border-radius: 3px;
  box-shadow: 0 6px 18px -6px rgb(0 0 0 / 0.35);
  background: #fff;
  transition: transform var(--t) var(--ease);
}
a.card:hover .thumb img {
  transform: translateY(-4px) rotate(-1deg);
}
.badge {
  position: absolute;
  top: 10px;
  inset-inline-start: 10px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
  font-size: 20px;
}
/* Plays on the phone too: a small mark in the picture's other corner. */
.phone-mark {
  position: absolute;
  top: 10px;
  inset-inline-end: 10px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--accent-primary);
  box-shadow: var(--shadow-sm);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.thumb.empty .badge {
  position: static;
  width: 64px;
  height: 64px;
  font-size: 34px;
  border-radius: 20px;
}
.card-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--sp-4);
  flex: 1;
}
.card strong {
  font-family: "Rubik", "Heebo", sans-serif;
  font-size: var(--fs-lg);
}
.desc {
  font-size: var(--fs-sm);
  color: var(--muted);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.kinds {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--accent-secondary);
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: auto;
  padding-top: 6px;
}
.tag {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: var(--r-pill);
  border: 1px solid var(--border);
  color: var(--muted);
}
.tag.level {
  font-weight: 700;
  border-color: transparent;
}
.tag.l1 {
  background: var(--ok-bg);
  color: var(--ok);
}
.tag.l2 {
  background: var(--warn-bg);
  color: var(--warn);
}
.tag.l3 {
  background: var(--err-bg);
  color: var(--err);
}
.tag.prep {
  border-style: dashed;
}
.card.planned {
  opacity: 0.7;
}
.card em {
  font-style: normal;
  font-size: var(--fs-xs);
  color: var(--muted);
}
.planned-h {
  margin: var(--sp-10) 0 var(--sp-2);
  font-size: var(--fs-xl);
  color: var(--muted);
}
.none {
  margin-top: var(--sp-4);
  color: var(--muted);
}

.hub-links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 24px;
  margin-top: var(--sp-12);
  padding-top: var(--sp-4);
  border-top: 1px solid var(--border);
  font-size: var(--fs-md);
}
.hub-links a {
  font-weight: 600;
  text-decoration: none;
}
.hub-links a:hover {
  text-decoration: underline;
}
.hub-links .build {
  margin-inline-start: auto;
  color: var(--muted);
  font-size: var(--fs-xs);
}
.hub-links .build .sha {
  font-family: ui-monospace, monospace;
  font-weight: 400;
}

@media (max-width: 1100px) {
  .bar {
    position: static;
  }
}
@media (max-width: 800px) {
  .ways {
    grid-template-columns: 1fr;
  }
  h1 {
    font-size: var(--fs-3xl);
  }
}
@media (max-width: 600px) {
  .hub {
    padding: var(--sp-6) var(--sp-4) var(--sp-10);
  }
  .all-head h2 {
    font-size: var(--fs-2xl);
  }
  .cards {
    grid-template-columns: 1fr 1fr;
    gap: var(--sp-3);
  }
  .desc,
  .tags {
    display: none;
  }
  .card-body {
    padding: var(--sp-3);
  }
  .card strong {
    font-size: var(--fs-md);
  }
}
</style>
