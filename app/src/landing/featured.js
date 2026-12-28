// Featured games on the home page: the site's own choice (public/featured.json,
// slugs in order, with an optional note), filled in from the games site's
// list. Only text from there is shown; nothing from it runs here.
import { SITE } from "../publish/github.js";

export const PLAY = "play.html";

/** The featured games that are still published, in the chosen order. */
export function pickFeatured(featured, games) {
  const bySlug = new Map((Array.isArray(games) ? games : []).filter((g) => g?.slug).map((g) => [g.slug, g]));
  return (Array.isArray(featured) ? featured : [])
    .map((f) => (typeof f === "string" ? { slug: f } : f))
    .filter((f) => f?.slug && bySlug.has(f.slug))
    .map((f) => ({ ...bySlug.get(f.slug), note: f.note || null }));
}

export async function loadFeatured(fetchFn = fetch) {
  try {
    const [featured, games] = await Promise.all([
      fetchFn("featured.json", { cache: "no-cache" }).then((r) => r.json()),
      fetchFn(`${SITE}games.json`, { cache: "no-cache" }).then((r) => r.json()),
    ]);
    return pickFeatured(featured, games);
  } catch {
    return [];
  }
}

const el = (tag, className, text) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
};

/** A featured game's note in the reader's language; else English (Hebrew only for Hebrew readers). */
export function noteIn(g, lang) {
  const note = g?.note || {};
  return note[lang] || (lang === "he" ? note.he || note.en : note.en || note.he) || g?.lead || "";
}

/** Cards for the home page, built from text only. */
export function featuredCards(items, lang, words) {
  return items.map((g) => {
    const li = el("li", "rounded-2xl bg-card border border-slatecanyon/15 shadow-xs p-5 flex flex-col gap-3");
    const body = el("div", "flex flex-col gap-2 flex-1");
    body.dir = g.lang === "he" ? "rtl" : "ltr";
    if (g.badge) body.append(el("span", "self-start text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-slatecanyon/8 text-slatecanyon/70", g.badge));
    body.append(el("h4", "heading-font text-lg font-extrabold leading-snug", g.title || g.slug));
    const note = noteIn(g, lang);
    if (note) body.append(el("p", "text-sm text-slatecanyon/75 leading-relaxed", note));
    if (g.icons?.length) {
      const icons = el("div", "flex flex-wrap gap-1");
      icons.ariaHidden = "true";
      for (const i of g.icons) icons.append(el("span", "w-7 h-7 rounded-lg bg-slatecanyon/6 flex items-center justify-center text-sm", i));
      body.append(icons);
    }
    body.append(el("span", "text-xs text-slatecanyon/75", words.stations(g.stations || 0)));
    const actions = el("div", "flex gap-2");
    const slug = encodeURIComponent(g.slug);
    const page = el("a", "flex-1 text-center px-3 py-2.5 rounded-xl bg-slatecanyon/8 hover:bg-slatecanyon/15 text-sm font-bold transition-colors", words.page);
    page.href = `${SITE}${slug}/`;
    const play = el("a", "flex-1 text-center px-3 py-2.5 rounded-xl bg-terracotta hover:bg-terracottadark text-onaccent text-sm font-bold transition-colors", words.play);
    play.href = `${PLAY}?g=${slug}`;
    actions.append(page, play);
    li.append(body, actions);
    return li;
  });
}
