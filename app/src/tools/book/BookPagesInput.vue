<script setup>
// The pages of a real book: for each, the page number printed in the book
// and its text line by line, typed or read from a photo.
import { ref } from "vue";
import { lang, t } from "../../i18n.js";
import { readPhoto } from "./ocr.js";

const pages = defineModel({ type: Array, required: true });
const busy = ref({}); // page index -> progress (0..1) while reading a photo
const failed = ref({});

async function fromPhoto(i, e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  busy.value = { ...busy.value, [i]: 0 };
  failed.value = { ...failed.value, [i]: false };
  try {
    const text = await readPhoto(file, (p) => (busy.value = { ...busy.value, [i]: p }), lang.value);
    pages.value[i].text = text;
  } catch {
    failed.value = { ...failed.value, [i]: true };
  } finally {
    const { [i]: _, ...rest } = busy.value;
    busy.value = rest;
  }
}

function addPage() {
  const last = pages.value[pages.value.length - 1];
  const next = last && parseInt(last.number, 10) ? parseInt(last.number, 10) + 1 : "";
  pages.value.push({ number: next, text: "" });
}
</script>

<template>
  <div class="book-pages">
    <div v-for="(p, i) in pages" :key="i" class="page">
      <div class="head">
        <label :for="`bp-num-${i}`">{{ t("book.pageNumber") }}</label>
        <input :id="`bp-num-${i}`" type="number" min="1" v-model="p.number" class="num" />
        <label class="photo">
          <input type="file" accept="image/*" @change="fromPhoto(i, $event)" :disabled="i in busy" />
          <span>{{ i in busy ? t("book.reading", { pct: Math.round(busy[i] * 100) }) : t("book.fromPhoto") }}</span>
        </label>
        <button v-if="pages.length > 1" class="remove" @click="pages.splice(i, 1)" :title="t('book.removePage')">✕</button>
      </div>
      <textarea v-model="p.text" dir="auto" :placeholder="t('book.pageTextHint')" />
      <p v-if="failed[i]" class="err">{{ t("book.photoFailed") }}</p>
    </div>
    <button @click="addPage">{{ t("book.addPage") }}</button>
  </div>
</template>

<style scoped>
.book-pages {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.page {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.head label {
  margin: 0;
}
.num {
  width: 70px;
}
.photo {
  position: relative;
  margin-inline-start: auto !important;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: var(--copper);
}
.photo input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.remove {
  padding: 2px 8px;
}
textarea {
  min-height: 120px;
  white-space: pre;
  overflow-x: auto;
}
.err {
  color: #b00020;
  font-size: 13px;
  margin: 0;
}
</style>
