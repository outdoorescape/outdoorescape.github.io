<script setup>
// The cipher's key: a compact two-row table per chunk of the alphabet,
// letters on top and their codes underneath.
defineProps({
  chunks: { type: Array, required: true }, // [[{ plain, code }]]
  plainLabel: { type: String, required: true },
  codeLabel: { type: String, required: true },
  sizePt: { type: Number, required: true },
  dir: { type: String, default: "rtl" },
});
</script>

<template>
  <div class="key-tables" :dir="dir" :style="{ fontSize: `${sizePt}pt` }">
    <table v-for="(chunk, k) in chunks" :key="k">
      <tr>
        <th>{{ plainLabel }}</th>
        <td v-for="r in chunk" :key="r.plain" class="plain">{{ r.plain }}</td>
      </tr>
      <tr>
        <th>{{ codeLabel }}</th>
        <td v-for="r in chunk" :key="r.plain" class="code"><bdi>{{ r.code }}</bdi></td>
      </tr>
    </table>
  </div>
</template>

<style scoped>
.key-tables {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
}
table {
  border-collapse: collapse;
}
th {
  font-family: "Heebo", Arial, sans-serif;
  font-size: 0.55em;
  font-weight: 600;
  color: #444;
  padding-inline-end: 0.5em;
  text-align: end;
  white-space: nowrap;
}
td {
  border: 0.5pt solid #333;
  text-align: center;
  padding: 0.12em 0.18em;
  min-width: 1.15em;
  font-family: "Heebo", Arial, sans-serif;
  white-space: nowrap;
}
td.plain {
  font-weight: 700;
  background: #f1f1f1;
}
</style>
