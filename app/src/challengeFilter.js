// The hub's challenge filters: what kind of puzzle, how hard, what the answer
// is, what's needed besides printing and whether it plays on the phone too,
// plus a search by words. Each filter
// holds the values chosen (none means "any"); a challenge shows when it has
// one of the chosen values in every filter.

export const FILTERS = {
  kind: ["cipher", "words", "logic", "hands", "way"],
  level: ["1", "2", "3"],
  gives: ["number", "word", "sentence", "place"],
  prep: ["print", "cut", "extra"],
  play: ["paper", "phone"],
};

export const SORTS = ["studio", "easy", "name"];

export const emptyFilter = () => ({ q: "", kind: [], level: [], gives: [], prep: [], play: [] });

/** A remembered filter, from any older form (single values) to today's. */
export function readFilter(saved) {
  const f = emptyFilter();
  if (!saved || typeof saved !== "object") return f;
  if (typeof saved.q === "string") f.q = saved.q;
  for (const key of Object.keys(FILTERS)) {
    const v = saved[key];
    const list = Array.isArray(v) ? v : v ? [v] : [];
    f[key] = list.map(String).filter((x) => FILTERS[key].includes(x));
  }
  return f;
}

const valuesOf = (c, key) => {
  // Where it plays: on the phone too (challenges.js phone), or on paper only.
  if (key === "play") return [c.phone ? "phone" : "paper"];
  const v = key === "level" ? String(c.level) : c[key];
  return Array.isArray(v) ? v : v ? [v] : [];
};

// Letters only, lower case, without Hebrew vowel points or accents.
const fold = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u0591-\u05c7]/g, "")
    .toLowerCase();

/** Every word searched for is somewhere in the name or description, in any language. */
export function found(c, q) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fold([...Object.values(c.name || {}), ...Object.values(c.desc || {})].join(" "));
  return words.every((w) => text.includes(w));
}

export function matches(c, f = {}, skip = null) {
  for (const key of Object.keys(FILTERS)) {
    if (key === skip) continue;
    const chosen = f[key] || [];
    if (chosen.length && !valuesOf(c, key).some((v) => chosen.includes(v))) return false;
  }
  return found(c, f.q);
}

export const filterList = (list, f) => list.filter((c) => matches(c, f));

/**
 * How many challenges each value would show, given everything else chosen:
 * { kind: { cipher: 9, ... }, ... }.
 */
export function counts(list, f) {
  const out = {};
  for (const [key, values] of Object.entries(FILTERS)) {
    const rest = list.filter((c) => matches(c, f, key));
    out[key] = Object.fromEntries(values.map((v) => [v, rest.filter((c) => valuesOf(c, key).includes(v)).length]));
  }
  return out;
}

export const isFiltered = (f) => !!(f.q?.trim() || Object.keys(FILTERS).some((k) => f[k]?.length));

export function sortList(list, how, lang) {
  if (how === "easy") return [...list].sort((a, b) => a.level - b.level);
  if (how === "name") return [...list].sort((a, b) => (a.name[lang] ?? a.name.en).localeCompare(b.name[lang] ?? b.name.en, lang));
  return list;
}
