<script setup>
// The quick-game wizard: hiding places in, a whole game out.
import { computed, ref, watch } from "vue";
import "./quickMessages.js";
import { lang, t } from "../i18n.js";
import { createFromPlan } from "./events.js";
import { pictureFor, picturesFor } from "../tools/pictures/pictures.js";
import { detailCrop } from "../tools/photoclue/photoclue.js";
import { STORIES } from "./stories.js";
import { AGES, LOCKS, MAX_STATIONS, MIN_STATIONS, PLACES, WHERES, maxTeams, placesNeeded, quickMinutes, quickTeamPlans } from "./quick.js";
import PhotoNotice from "../components/PhotoNotice.vue";

const emit = defineEmits(["close"]);
const name = ref("");
const where = ref("home");
const ages = ref("7-10");
const n = ref(4);
const lock = ref("3");
const teams = ref(1);
// A story to start with: picked for the youngest, open to everyone.
const story = ref("");
watch(ages, (a) => {
  if (a === "5-7" && !story.value) story.value = STORIES[0].id;
});
const teamsMax = computed(() => maxTeams(n.value));
watch(teamsMax, (m) => (teams.value = Math.min(teams.value, m)));
const places = ref(Array(MAX_STATIONS).fill(""));
// For each place: its picture ("auto": found from its words, "": none) and a photo.
const pictures = ref(Array(MAX_STATIONS).fill("auto"));
const photos = ref(Array(MAX_STATIONS).fill(""));
// What each photo becomes: a jigsaw, or a close-up of its most detailed part.
const photoUse = ref(Array(MAX_STATIONS).fill("jigsaw"));
const crops = ref(Array(MAX_STATIONS).fill(null));
const young = computed(() => ages.value === "5-7");
const pictureList = computed(() => picturesFor(where.value));
const autoPicture = (i) => pictureFor(places.value[i]);
const problem = ref(null);

const need = computed(() => placesNeeded(n.value, lock.value));
const ideas = computed(() => {
  const used = new Set(places.value.slice(0, need.value).map((p) => p.trim()));
  return PLACES[lang.value === "he" ? "he" : "en"][where.value].filter((p) => !used.has(p));
});
const minutes = computed(() => quickMinutes(n.value, ages.value));
watch([n, lock, where, places, photos], () => (problem.value = null), { deep: true });

// A photo of the place, made smaller to keep in the browser: about 300 KB,
// still sharp enough for a close-up of a part of it.
const PHOTO_SIDE = 1400;
const LOOK_SIDE = 200;
function takePhoto(i, e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    photos.value[i] = canvas.toDataURL("image/jpeg", 0.75);
    // A small grey copy to find the part with the most to see in it.
    const k2 = LOOK_SIDE / Math.max(canvas.width, canvas.height);
    const look = document.createElement("canvas");
    look.width = Math.max(1, Math.round(canvas.width * k2));
    look.height = Math.max(1, Math.round(canvas.height * k2));
    const ctx = look.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, look.width, look.height);
    const px = ctx.getImageData(0, 0, look.width, look.height).data;
    const gray = new Float32Array(look.width * look.height);
    for (let j = 0; j < gray.length; j++) gray[j] = 0.3 * px[j * 4] + 0.59 * px[j * 4 + 1] + 0.11 * px[j * 4 + 2];
    crops.value[i] = detailCrop(gray, look.width, look.height, 0.3);
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    problem.value = t("quick.err.photo");
    URL.revokeObjectURL(url);
  };
  img.src = url;
}
// The browser keeps about 5 MB for everything: each team's game keeps its own copy.
const PHOTO_ROOM = 3_200_000;

function label(i) {
  return lock.value === "none" && i === need.value - 1 ? t("quick.treasureAt") : t("quick.placeFor", { n: i + 2 });
}
function fill(idea) {
  const i = places.value.slice(0, need.value).findIndex((p) => !p.trim());
  if (i >= 0) places.value[i] = idea;
}
function create() {
  const size = photos.value.slice(0, need.value).reduce((sum, p) => sum + p.length, 0) * teams.value;
  if (size > PHOTO_ROOM) {
    problem.value = t("quick.err.photosTooBig");
    return;
  }
  const made = quickTeamPlans({
    lang: lang.value,
    where: where.value,
    ages: ages.value,
    lock: lock.value,
    n: n.value,
    places: places.value.slice(0, need.value),
    pictures: pictures.value.slice(0, need.value).map((v) => (v === "auto" ? undefined : v)),
    story: story.value,
    photos: photos.value.slice(0, need.value).map((src, i) => (src ? { src, use: photoUse.value[i], crop: crops.value[i] } : "")),
    name: name.value,
    teams: teams.value,
    seed: Date.now() % 100000,
  });
  if (made.problems) {
    const p = made.problems[0];
    problem.value = t(`quick.err.${p.code}`, { place: p.place || "" });
    return;
  }
  const created = made.plans.map((plan) => createFromPlan(plan, lang.value));
  location.hash = `#/event/${created[0].id}`;
}
</script>

<template>
  <section class="quick">
    <h2>{{ t("quick.heading") }}</h2>
    <p class="hint">{{ t("quick.lead") }}</p>

    <label class="field">
      <span>{{ t("quick.name") }}</span>
      <input type="text" dir="auto" v-model="name" />
    </label>

    <div class="field">
      <span>{{ t("quick.where") }}</span>
      <div class="seg">
        <button v-for="w in WHERES" :key="w" :class="{ on: where === w }" @click="where = w">{{ t(`quick.where.${w}`) }}</button>
      </div>
    </div>
    <div class="row">
      <div class="field">
        <span>{{ t("quick.ages") }}</span>
        <div class="seg">
          <button v-for="a in AGES" :key="a" :class="{ on: ages === a }" @click="ages = a"><bdi>{{ a }}</bdi></button>
        </div>
      </div>
      <div class="field">
        <span>{{ t("quick.count") }}</span>
        <div class="seg">
          <button v-for="k in MAX_STATIONS - MIN_STATIONS + 1" :key="k" :class="{ on: n === k + MIN_STATIONS - 1 }" @click="n = k + MIN_STATIONS - 1">
            {{ k + MIN_STATIONS - 1 }}
          </button>
        </div>
      </div>
    </div>
    <div class="field">
      <span>{{ t("quick.teams") }}</span>
      <div class="seg">
        <button v-for="k in teamsMax" :key="k" :class="{ on: teams === k }" @click="teams = k">{{ k === 1 ? t("quick.oneTeam") : k }}</button>
      </div>
      <p v-if="teams > 1" class="hint">{{ t("quick.teamsHint", { n: teams }) }}</p>
    </div>
    <label class="field">
      <span>{{ t("quick.story") }}</span>
      <select v-model="story">
        <option value="">{{ t("quick.storyOff") }}</option>
        <option v-for="st in STORIES" :key="st.id" :value="st.id">{{ st.icon }} {{ st[lang === "he" ? "he" : "en"].title }}</option>
      </select>
    </label>
    <div class="field">
      <span>{{ t("quick.lock") }}</span>
      <div class="seg">
        <button v-for="l in LOCKS" :key="l" :class="{ on: lock === l }" @click="lock = l">{{ t(`quick.lock.${l}`) }}</button>
      </div>
    </div>

    <div class="field">
      <span>{{ t("quick.places") }}</span>
      <p class="hint">{{ t("quick.placesHint") }}</p>
      <ol class="places">
        <li v-for="i in need" :key="i">
          <label>
            <span>{{ label(i - 1) }}</span>
            <input type="text" dir="auto" v-model="places[i - 1]" />
          </label>
          <div class="extras">
            <select v-if="young && !photos[i - 1]" v-model="pictures[i - 1]" class="picture" :aria-label="t('quick.picture')">
              <option value="auto">{{ autoPicture(i - 1) ? `${autoPicture(i - 1).emoji} ${autoPicture(i - 1)[lang]}` : t("quick.noPictureFound") }}</option>
              <option value="">{{ t("quick.noPicture") }}</option>
              <option v-for="p in pictureList" :key="p.id" :value="p.id">{{ p.emoji }} {{ p[lang] }}</option>
            </select>
            <img v-if="photos[i - 1]" :src="photos[i - 1]" class="thumb" alt="" />
            <select v-if="photos[i - 1]" v-model="photoUse[i - 1]" class="picture" :aria-label="t('quick.photoUse')">
              <option value="jigsaw">🧩 {{ t("quick.photoJigsaw") }}</option>
              <option value="closeup">🔎 {{ t("quick.photoCloseup") }}</option>
            </select>
            <button v-if="photos[i - 1]" type="button" class="chip" @click="photos[i - 1] = ''">✕ {{ t("quick.photoRemove") }}</button>
            <label v-else class="chip photo-btn">
              📷 {{ t("quick.photo") }}
              <input type="file" accept="image/*" capture="environment" hidden @change="takePhoto(i - 1, $event)" />
            </label>
          </div>
        </li>
      </ol>
      <p class="hint">{{ young ? t("quick.youngHint") : t("quick.photoHint") }}</p>
      <PhotoNotice />
      <p v-if="lock !== 'none'" class="hint">🔒 {{ t("quick.boxNote") }}</p>
      <div class="ideas">
        <span>{{ t("quick.ideas") }}</span>
        <button v-for="idea in ideas" :key="idea" class="chip" @click="fill(idea)">{{ idea }}</button>
      </div>
    </div>

    <p v-if="problem" class="problem">{{ problem }}</p>
    <div class="actions">
      <button class="primary" @click="create">{{ t("quick.create") }}</button>
      <span class="summary">{{ t("quick.summary", { n, min: minutes }) }}</span>
      <button class="ghost" @click="emit('close')">{{ t("quick.cancel") }}</button>
    </div>
  </section>
</template>

<style scoped>
.quick {
  margin: 18px 0;
  padding: 16px 18px;
  border: 1px solid var(--copper);
  border-radius: 12px;
  background: var(--panel);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
h2 {
  margin: 0;
  font-size: 18px;
}
.hint {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field > span {
  font-weight: 600;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
}
.seg {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.seg button.on {
  background: var(--copper);
  border-color: var(--copper);
  color: #fff;
}
.places {
  margin: 0;
  padding-inline-start: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.places label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.places label span {
  min-width: 110px;
  color: var(--muted);
}
.places input {
  flex: 1;
  min-width: 180px;
}
.extras {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 4px 0 6px;
  padding-inline-start: 118px;
}
.picture {
  font-size: 14px;
}
.thumb {
  width: 44px;
  height: 44px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border);
}
.photo-btn {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--border);
}
.ideas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.chip {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 13px;
}
.problem {
  margin: 0;
  color: var(--bad, #a33);
  font-weight: 600;
}
.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.summary {
  color: var(--muted);
}
.actions .ghost {
  margin-inline-start: auto;
}
/* On a phone: full-width choices big enough for a thumb. */
@media (max-width: 560px) {
  .quick {
    padding: 14px 12px;
    margin-inline: -4px;
  }
  .seg button {
    flex: 1 1 auto;
    min-height: 42px;
  }
  .places label span {
    min-width: 0;
    flex-basis: 100%;
  }
  .extras {
    padding-inline-start: 0;
  }
  .places input {
    min-width: 0;
    width: 100%;
    font-size: 16px; /* no zoom on focus */
  }
  .chip {
    min-height: 34px;
  }
  .actions .primary {
    flex: 1 1 100%;
    min-height: 46px;
  }
}
</style>
