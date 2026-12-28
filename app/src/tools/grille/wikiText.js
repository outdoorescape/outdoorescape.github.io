// A cover text from Wikipedia: look up a few articles on a topic and find in
// them the shortest run of paragraphs that fits the message, with the windows
// kept apart. Only the topic is sent to Wikipedia; the message stays here.

import { gridLayout, placeWindows, prepare, solve } from "./grille.js";
import { sheetLang } from "../../i18n.js";

const WIKIS = ["he", "en", "es"];
const API = (lang) => `https://${WIKIS.includes(lang) ? lang : "en"}.wikipedia.org/w/api.php`;

/**
 * An article's plain text as paragraphs fit for a cover: no vowel marks,
 * nothing in brackets, no headings, lists or short lines.
 */
export function cleanExtract(text) {
  return String(text || "")
    .split(/\n+/)
    .map((p) =>
      p
        .replace(/[\u0591-\u05C7]/g, "") // vowel marks and cantillation
        .replace(/\[[^\]]*\]/g, "")
        .replace(/\([^()]*\)/g, "")
        .replace(/\([^()]*\)/g, "") // one level of nesting
        .replace(/\s+([,.;:])/g, "$1")
        .replace(/\s{2,}/g, " ")
        .trim(),
    )
    .filter((p) => p.length >= 80 && !/^=/.test(p) && /[.!?״"]$/.test(p));
}

/** Up to `limit` article titles for a topic. */
export async function searchArticles(topic, lang, { fetch: get = fetch, limit = 6 } = {}) {
  const q = new URLSearchParams({ action: "query", list: "search", srsearch: topic, srlimit: String(limit), srnamespace: "0", format: "json", origin: "*" });
  const r = await get(`${API(lang)}?${q}`);
  if (!r.ok) throw new Error("search failed");
  return ((await r.json()).query?.search || []).map((x) => x.title);
}

/** An article's paragraphs (see cleanExtract). */
export async function fetchArticle(title, lang, { fetch: get = fetch } = {}) {
  const q = new URLSearchParams({ action: "query", prop: "extracts", explaintext: "1", redirects: "1", titles: title, format: "json", origin: "*" });
  const r = await get(`${API(lang)}?${q}`);
  if (!r.ok) throw new Error("article failed");
  const page = Object.values((await r.json()).query?.pages || {})[0] || {};
  return cleanExtract(page.extract);
}

// The smallest font a found text may need on the page.
export const MIN_FOUND_PT = 11;

const letters = (s) => [...s].filter((c) => /\p{L}|\p{N}/u.test(c)).length;
const sentences = (p) => p.match(/[^.!?]+[.!?]+["״']?\s*/g) || [p];

/** Whether a cover fits the message on the page with no warnings at all, in a layout; the seed that does it, or 0. */
export function cleanSeed(prep, layout, settings, seeds = 6) {
  // Not crammed into a small font to fit.
  if (!layout.fits || (!prep.fixedPt && layout.fontPt < MIN_FOUND_PT)) return 0;
  const spread = settings.spread !== false;
  for (let seed = 1; seed <= seeds; seed++) {
    // A quick try with the windows apart; a text it can't do soon is passed over.
    if (!solve(layout, prep.target, { norm: prep.norm, seed, spread, spacing: "strict", stepLimit: 40000 }).solution) continue;
    if (!placeWindows(prep, layout, { seed, spread }).problems.length) return seed;
  }
  return 0;
}

/** The check without a browser: the typewriter grid layout. Returns a seed, or 0. */
export function gridCheck(settings, cover) {
  const prep = prepare({ ...settings, cover });
  if (prep.problems.length) return 0;
  return cleanSeed(prep, gridLayout(prep), settings);
}

/**
 * The shortest run of whole paragraphs that fits, then trimmed by whole
 * sentences at its end while it still does; or null. check(cover) → a seed
 * that places the windows cleanly, or 0 (the tool measures flowing text in
 * the page itself). A cheap first test skips runs that can't fit at all.
 */
export async function bestPassage(paragraphs, settings, { check = (c) => gridCheck(settings, c), maxLetters = 2200 } = {}) {
  let best = null;
  const seen = new Map();
  const measured = check;
  check = async (cover) => {
    if (!seen.has(cover)) seen.set(cover, await measured(cover));
    return seen.get(cover);
  };
  // The message's letters are there, in order (whatever the layout).
  const order = (cover) => {
    const prep = prepare({ ...settings, cover });
    if (prep.problems.length) return false;
    let t = 0;
    for (const c of gridLayout(prep).cells) if (t < prep.target.length && prep.norm(c.char) === prep.target[t]) t++;
    return t === prep.target.length;
  };
  for (let i = 0; i < paragraphs.length; i++) {
    for (let j = i + 1; j <= paragraphs.length; j++) {
      const run = paragraphs.slice(i, j);
      const n = letters(run.join(" "));
      if (best && n >= best.letters) break;
      if (n > maxLetters) break;
      if (!order(run.join("\n\n"))) continue;
      let seed = await check(run.join("\n\n"));
      if (!seed) continue;
      // Shorter still: the fewest sentences of the last paragraph that still
      // fit (found by halving, as each check measures the page).
      const head = run.slice(0, -1);
      const last = sentences(run[run.length - 1]);
      const withN = (k) => [...head, last.slice(0, k).join("").trim()].join("\n\n");
      let lo = 0, hi = last.length; // hi sentences fit
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        const ok = order(withN(mid)) && (await check(withN(mid)));
        if (ok) [hi, seed] = [mid, ok];
        else lo = mid;
      }
      const text = withN(hi);
      best = { text, letters: letters(text), seed };
      break;
    }
  }
  return best;
}

/**
 * Passages from Wikipedia for the message in settings: [{ title, lang, text,
 * letters, seed }], shortest first, at most `count`. lang: the message's language
 * (Spanish when it has Spanish letters or the studio is in Spanish: see sheetLang).
 * onProgress(done, total) as articles are tried.
 */
export async function findPassages(topic, settings, { fetch: get = fetch, count = 3, onProgress = () => {}, check, ui } = {}) {
  const lang = sheetLang(settings.secret || topic, ui);
  const titles = await searchArticles(topic, lang, { fetch: get });
  const articles = await Promise.all(titles.map((t) => fetchArticle(t, lang, { fetch: get }).catch(() => [])));
  const found = [];
  for (let k = 0; k < titles.length; k++) {
    onProgress(k, titles.length);
    await new Promise((r) => setTimeout(r)); // let the page draw between articles
    // Once there are enough, only shorter ones are worth looking for.
    const maxLetters = found.length >= count ? found[count - 1].letters - 1 : 2200;
    const best = await bestPassage(articles[k], settings, { maxLetters, ...(check ? { check } : {}) });
    if (best) {
      found.push({ title: titles[k], lang, ...best });
      found.sort((a, b) => a.letters - b.letters);
    }
  }
  onProgress(titles.length, titles.length);
  return { titles, passages: found.sort((a, b) => a.letters - b.letters).slice(0, count) };
}
