// Publishing a game to the games' site: its phone game, public page and
// sealed organisers' page. Used by an event's publish panel and by the
// events page's "republish everything that changed".
import { lang as studioLang, t } from "../i18n.js";
import { challengeOf, gameTheme, settingsOf, stationKey } from "./events.js";
import { captureSheets, sheetStyles } from "./capture.js";
import { printsPuzzle } from "./mixed.js";
import { ruleCardKey } from "./codeRule.js";
import { hasPhotos, linkPhotos } from "../account/photos.js";
import { buildOrganiserPage, buildPublicPage, challengeLookup, locksNeeded, pageDefaults } from "./gamepage.js";
import BoxLabels from "./BoxLabels.vue";
import DaySheet from "./DaySheet.vue";
import { CHALLENGES } from "../challenges.js";
import { sealedPage } from "./seal.js";
import { buildPlay } from "../play/gamelink.js";
import { gameUrls, PLAY, MAIN, SITE, slugOf } from "../publish/github.js";
import { publishFiles } from "../publish/publisher.js";
import { requestSent } from "../publish/requests.js";
import { gameEntry } from "../publish/entry.js";
import { SHARE_FILE, shareImage } from "../publish/shareImage.js";
import { THEMES } from "../theme.js";

export const FILES = ["game.json", "index.html", "organisers.html", SHARE_FILE];

/**
 * Publish (or republish) one event, through the server or with a token
 * (`who`, see publisher.js). progress(text) is told
 * what is happening. Returns { changed } (the files that changed on the
 * site, and `live`: what to watch for until the site serves it), or
 * { waiting } when it waits for an admin's approval.
 * Throws an error whose code names what went wrong.
 */
export async function publishGame(ev, who, progress = () => {}) {
  const lang = studioLang.value;
  const nameOf = (type) => challengeOf({ type })?.name[ev.page?.lang || lang] || "";
  const slug = slugOf(ev);
  ev.play ||= {};
  ev.play.id ||= Math.random().toString(36).slice(2, 10);
  const page = { ...pageDefaults(lang), ...ev.page };
  const target = gameUrls(slug, PLAY);
  // The puzzle pages go in the phone game, each locked in its station's box;
  // with an organisers' page, the answer keys too, for its print pack.
  const withOrganisers = !!page.passphrase.trim();
  const sheets = [];
  const pack = [];
  const extras = {};
  let css = "";
  // The players' pages can also be printed from the public page (no answers).
  const printPublic = ev.play.printPublic !== false;
  if (ev.play.sheets !== false || withOrganisers || printPublic) {
    const roles = withOrganisers ? ["puzzle", "key"] : ["puzzle"];
    for (const [i, st] of ev.stations.entries()) {
      progress(t("pub.copying", { n: i + 1, of: ev.stations.length }));
      const component = challengeOf(st)?.component;
      const got = component ? await captureSheets(component, stationKey(ev.id, st.id), roles, {}, { teamMark: ev.team || null, cardTheme: gameTheme(ev) }) : [];
      // The rule from its answer to its lock's code, with its pages (codeRule.js):
      // printed even when the station is on the phone (its lock isn't).
      const rule = ruleCardKey(ev, st);
      const ruleCard = rule ? (await captureSheets(challengeOf({ type: "lock-code" }).component, rule, ["puzzle"], {}, { teamMark: ev.team || null, cardTheme: gameTheme(ev) })).map((x) => (roles.length > 1 ? { ...x, role: "puzzle" } : x)) : [];
      // The drawings are for the phone only; a phone station's players' pages
      // aren't printed (unless as a spare), its answers are.
      // The organisers' answer page for the rule: how the answer becomes the code.
      const ruleKey = withOrganisers && ruleCardKey(ev, st, localStorage, { key: true });
      const ruleAnswer = ruleKey ? (await captureSheets(challengeOf({ type: "lock-code" }).component, ruleKey, ["key"], {}, { cardTheme: gameTheme(ev) })).map((x) => ({ ...x, role: "key" })) : [];
      const printed = [...(printsPuzzle(ev, st) ? got : got.filter((x) => x.role === "key")), ...ruleCard, ...ruleAnswer];
      pack.push(printed.map(({ figs, ...sheet }) => sheet));
      got.push(...ruleCard);
      if (ev.play.sheets !== false) sheets.push(got.filter((x) => !x.role || x.role === "puzzle").map(({ html, w, h, figs }) => ({ html, w, h, ...(figs ? { figs } : {}) })));
    }
    if (pack.some((s) => s.length)) css = await sheetStyles();
    // The organisers' page can print the game day's sheet and the box labels too.
    if (withOrganisers) {
      const keyOnly = async (component) => (await captureSheets(component, "", ["key"], { event: ev }, { cardTheme: gameTheme(ev) })).map((x) => ({ ...x, role: "key" }));
      extras.day = await keyOnly(DaySheet);
      if (locksNeeded(ev).locks.length) extras.labels = await keyOnly(BoxLabels);
      if (!css && (extras.day.length || extras.labels?.length)) css = await sheetStyles();
    }
    progress(t("pub.working"));
  }
  // Photos stay on our server (a month), linked to, not in the game's files on
  // GitHub: unless the organisers chose to put them in the game.
  const photos = [];
  if (ev.play.photosInGame !== true) {
    // The pages, and the drawings a phone card shows on its own.
    const pages = [...sheets.flat(), ...pack.flat(), ...sheets.flat().flatMap((s) => Object.values(s.figs || {}))];
    if (pages.some((s) => hasPhotos(s.html))) {
      progress(t("pub.photosSending"));
      const { texts } = await linkPhotos(pages.map((s) => s.html)).catch((e) => {
        throw Object.assign(e, { code: ["signed-out", "too-big", "not-a-photo"].includes(e.code) ? `photos-${e.code}` : e.code });
      });
      pages.forEach((s, i) => (s.html = texts[i]));
      for (const s of [...sheets.flat(), ...sheets.flat().flatMap((x) => Object.values(x.figs || {}))]) for (const m of s.html.matchAll(/https:\/\/[^"'()\s]+\/photos\/[0-9a-f]{40}/g)) if (!photos.includes(m[0])) photos.push(m[0]);
    }
  }
  const built = await buildPlay(ev, { nameOf, sheets, settingsOf: settingsOf(ev), photos });
  // The picture a shared link shows, in the game's colours.
  const entry = gameEntry(ev);
  const picture = await shareImage(
    entry,
    { stations: (n) => (page.lang === "he" ? (n === 1 ? "תחנה אחת" : `${n} תחנות`) : n === 1 ? "1 station" : `${n} stations`), site: SITE.replace(/^https:\/\/|\/$/g, "") },
    (THEMES[page.theme] || THEMES.sandstone).swatch,
  ).catch(() => null);
  const share = { url: target.page, image: picture ? `${target.page}${SHARE_FILE}` : "", description: entry.lead };
  const game = { v: 1, meta: built.meta, boxes: built.boxes };
  if (css && sheets.some((s) => s.length)) game.css = css;
  const files = [
    { name: "game.json", text: JSON.stringify(game) },
    {
      name: "index.html",
      text: buildPublicPage(ev, {
        root: MAIN,
        organiserFile: "organisers.html",
        withOrganisers: !!page.passphrase.trim(),
        playUrl: target.play,
        gallery: SITE,
        challengeOf: challengeLookup(CHALLENGES, page.lang),
        pack: printPublic && css ? { css, stations: pack } : null,
        share,
      }),
    },
  ];
  if (picture) files.push({ name: SHARE_FILE, b64: picture });
  if (page.passphrase.trim()) {
    const plain = buildOrganiserPage(ev, { nameOf, publicFile: "./", root: MAIN, settingsOf: settingsOf(ev), pack: withOrganisers && css ? { css, stations: pack, extras } : null });
    const title = `${page.title || ev.name} – ${page.lang === "he" ? "דף המארגנים" : "Organisers' page"}`;
    files.push({ name: "organisers.html", text: await sealedPage(plain, page.passphrase.trim(), title) });
  }
  // Without a passphrase there is no organisers' page: take down an old one.
  const remove = page.passphrase.trim() ? [] : ["organisers.html"];
  // A game moved to a new name: the old one comes down once the new one is up.
  const out = await publishFiles(who, slug, files, entry, { remove, event: ev.id, replaces: ev.publish?.slug || null });
  if (out.waiting) {
    requestSent(out.waiting);
    return out;
  }
  ev.publish = { slug: slug, at: Date.now() };
  return { ...out, live: { url: target.data, text: files[0].text } };
}
