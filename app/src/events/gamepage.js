// A game's web pages, made from an event: a public page for the players and
// their families (story, what to expect, the stations without answers) and an
// organisers' page with every answer, code and hint, which is sealed with a
// passphrase before it leaves the studio (see seal.js). Both are single,
// self-contained HTML files meant for the site's games/ folder.
import themesCss from "../themes.css?raw";
import { sealedPage } from "./seal.js";
import { placeOf } from "../play/gamelink.js";

/** Words printed on the pages themselves, in the page's language. */
const WORDS = {
  he: {
    studio: "לסטודיו",
    games: "משחקים",
    challenges: "האתגרים במשחק",
    challengesSub: "כל אחד מהם אפשר להכין בסטודיו, בחינם.",
    locks: { digits: "🔢 מנעול ספרות", letters: "🔤 מנעול אותיות", directions: "↕️ מנעול כיוונים", keypad: "🔘 מנעול לחצנים", key: "🗝️ מנעול עם מפתח", gps: "📍 נפתחת במקום עצמו", compass: "🧭 נפתחת במצפן של הטלפון" },
    play: "לשחק בטלפון",
    home: "Outdoor Escape",
    how: "איך זה עובד",
    stations: "מהלך המשחק",
    stationsSub: "בלי פתרונות ובלי קודים: אלה נמצאים רק בדף המארגנים.",
    station: (n) => `תחנה ${n}`,
    bring: "מה להביא",
    safety: "בטיחות:",
    forOrganisers: "למארגנים",
    organisersText: "בדף המארגנים יש את כל הפתרונות, הקודים והרמזים, וההכנות. הוא נעול בסיסמה כדי שהשחקנים לא יציצו.",
    organisersButton: "🔐 לדף המארגנים",
    ownGame: "לבנות משחק משלכם",
    orgTitle: "דף המארגנים",
    orgWarning: "הדף הזה מיועד למארגנים בלבד: יש בו את כל הפתרונות.",
    prep: "הכנות",
    timeline: "לוח זמנים",
    notes: "הערות",
    answer: "תשובה",
    code: "קוד",
    opens: "פותח",
    where: "איפה",
    challenge: "האתגר",
    hints: "רמזים",
    hint: (n) => `רמז ${n}`,
    gmNotes: "למנחה",
    summary: "כל הקודים במבט אחד",
    publicPage: "הדף הציבורי",
    print: "הדפסה",
    links: "קישורים",
    pack: "🖨 חבילת הדפסה",
    packText: "כל הדפים של המשחק, תחנה אחרי תחנה, מוכנים להדפסה כמו בסטודיו.",
    packCount: (p, k) => `${p} דפים לשחקנים · ${k} דפי פתרון`,
    packAll: "🖨 להדפיס הכול",
    packPuzzles: "רק דפי השחקנים",
    packKeys: "רק דפי הפתרון",
    packPlayersText: "דפי החידות של המשחק, תחנה אחרי תחנה, מוכנים להדפסה. אין בהם פתרונות.",
    packPages: (n) => (n === 1 ? "דף אחד" : `${n} דפים`),
    packPrintPlayers: "🖨 להדפיס את דפי המשחק",
  },
  en: {
    studio: "Studio",
    games: "Games",
    challenges: "The challenges in this game",
    challengesSub: "Each one can be made in the studio, for free.",
    locks: { digits: "🔢 Number lock", letters: "🔤 Letter lock", directions: "↕️ Directional lock", keypad: "🔘 Push-button lock", key: "🗝️ Key lock", gps: "📍 Opens at the place itself", compass: "🧭 Opens with the phone's compass" },
    play: "Play on your phone",
    home: "Outdoor Escape",
    how: "How it works",
    stations: "The game, stage by stage",
    stationsSub: "No answers and no codes here: those are only on the organisers' page.",
    station: (n) => `Station ${n}`,
    bring: "What to bring",
    safety: "Safety:",
    forOrganisers: "For organisers",
    organisersText: "The organisers' page has every answer, code and hint, and the preparations. It's locked with a passphrase so players can't peek.",
    organisersButton: "🔐 Organisers' page",
    ownGame: "Build your own game",
    orgTitle: "Organisers' page",
    orgWarning: "This page is for organisers only: it holds every answer.",
    prep: "Preparations",
    timeline: "Timeline",
    notes: "Notes",
    answer: "Answer",
    code: "Code",
    opens: "Opens",
    where: "Where",
    challenge: "Challenge",
    hints: "Hints",
    hint: (n) => `Hint ${n}`,
    gmNotes: "For the game master",
    summary: "Every code at a glance",
    publicPage: "The public page",
    print: "Print",
    links: "Links",
    pack: "🖨 Print pack",
    packText: "Every page of the game, station by station, ready to print as in the studio.",
    packCount: (p, k) => `${p} players' pages · ${k} answer-key pages`,
    packAll: "🖨 Print everything",
    packPuzzles: "Players' pages only",
    packKeys: "Answer keys only",
    packPlayersText: "The game's puzzle pages, station by station, ready to print. No answers on them.",
    packPages: (n) => (n === 1 ? "1 page" : `${n} pages`),
    packPrintPlayers: "🖨 Print the game's pages",
  },
};

/** A challenge as the public page shows it, from the studio's list. */
export function challengeLookup(challenges, lang) {
  return (type) => {
    const c = challenges.find((x) => x.id === type);
    return c ? { id: c.id, icon: c.icon, name: c.name[lang] || c.name.en } : null;
  };
}

/** The page fields an event starts with. */
export function pageDefaults(lang = "he") {
  return {
    lang,
    theme: "sandstone",
    where: "",
    fileName: "",
    badge: "",
    title: "",
    lead: "",
    facts: "",
    cards: "",
    showStations: true,
    bring: "",
    safety: "",
    links: "",
    prep: "",
    timeline: "",
    notes: "",
    passphrase: "",
  };
}

/** The station fields used by the pages (kept on the station itself). */
export const STATION_PAGE_FIELDS = ["icon", "teaser", "answer", "code", "hints", "gmNotes"];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const lines = (s) => String(s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const safeUrl = (u) => (/^(https?:|mailto:|\.{0,2}\/|[\w-]+\.html)/i.test(u.trim()) ? u.trim() : "");

/** Plain text to HTML: links made clickable, blank lines start paragraphs. */
export function richText(text) {
  return String(text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const html = esc(p)
        .replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`)
        .replace(/\n/g, "<br />");
      return `<p>${html}</p>`;
    })
    .join("\n");
}

/** "a | b | c" lines, split and trimmed. */
const parts = (line, n) => {
  const p = line.split("|").map((x) => x.trim());
  while (p.length < n) p.push("");
  return p;
};

/** File names for the two pages, from the page's setting or the event's name. */
export function fileNames(event) {
  const raw = (event.page?.fileName || event.name || "").toLowerCase();
  const base =
    raw
      .replace(/\.html$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "game";
  return { publicFile: `${base}.html`, organiserFile: `${base}-organisers.html` };
}

function head(page, title, extraCss = "") {
  const dir = page.lang === "he" ? "rtl" : "ltr";
  return `<!DOCTYPE html>
<html lang="${page.lang}" dir="${dir}" data-theme="${esc(page.theme || "sandstone")}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
${themesCss}
  :root { --line: color-mix(in srgb, var(--ink-muted) 22%, var(--bg-surface)); }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg-canvas); color: var(--ink-primary); font: 16px/1.6 system-ui, "Segoe UI", Arial, sans-serif; }
  a { color: inherit; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 0 20px; }
  header.top { border-bottom: 1px solid var(--line); background: var(--bg-canvas); position: sticky; top: 0; z-index: 5; }
  header.top .wrap { display: flex; align-items: center; gap: 16px; height: 58px; }
  .brand { font-weight: 800; text-decoration: none; }
  .spacer { flex: 1; }
  .hero { background: var(--bg-inverse); color: var(--ink-inverse); padding: 56px 0 60px; }
  .badge { display: inline-block; padding: 4px 12px; border-radius: 99px; background: color-mix(in srgb, var(--accent-highlight) 22%, transparent); color: var(--accent-highlight); font-size: 13px; font-weight: 700; margin-bottom: 14px; }
  h1 { font-size: clamp(30px, 5vw, 48px); line-height: 1.15; margin: 0 0 14px; }
  .lead { font-size: 18px; max-width: 640px; margin: 0 0 24px; opacity: 0.88; }
  .lead p { margin: 0 0 10px; }
  .facts { display: flex; flex-wrap: wrap; gap: 10px; }
  .play { margin: 0 0 22px; }
  .fact { padding: 8px 14px; border-radius: 10px; background: color-mix(in srgb, var(--ink-inverse) 10%, transparent); border: 1px solid color-mix(in srgb, var(--ink-inverse) 18%, transparent); font-size: 14px; font-weight: 600; }
  section { padding: 44px 0 8px; }
  h2 { font-size: 26px; margin: 0 0 6px; }
  .sub { color: var(--ink-muted); margin: 0 0 22px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; }
  .card { background: var(--bg-card); border: 1px solid var(--line); border-radius: 14px; padding: 18px; }
  .card .icon { font-size: 26px; }
  .card h3 { font-size: 17px; margin: 8px 0 6px; }
  .card p { margin: 0; color: var(--ink-muted); font-size: 15px; }
  ol.day { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 14px; }
  ol.day li { display: flex; gap: 16px; align-items: flex-start; background: var(--bg-card); border: 1px solid var(--line); border-radius: 14px; padding: 16px; }
  .lock { flex: none; width: 62px; height: 62px; border-radius: 12px; background: var(--bg-surface); display: grid; place-items: center; text-align: center; font-size: 12px; font-weight: 700; color: var(--ink-muted); line-height: 1.2; }
  .lock span { font-size: 22px; display: block; }
  ol.day h3 { margin: 0 0 4px; font-size: 17px; }
  ol.day p { margin: 0; color: var(--ink-muted); font-size: 15px; }
  .when { color: var(--accent-primary); font-weight: 700; font-size: 13px; }
  ul.plain { margin: 0; padding-inline-start: 22px; }
  .note { background: color-mix(in srgb, var(--accent-secondary) 10%, var(--bg-card)); border: 1px solid color-mix(in srgb, var(--accent-secondary) 30%, var(--bg-card)); border-radius: 14px; padding: 16px 18px; }
  .note p { margin: 0 0 6px; }
  .note strong { color: var(--accent-secondary); }
  .org { margin: 44px 0 56px; background: var(--bg-surface); border-radius: 18px; padding: 26px; display: flex; flex-wrap: wrap; gap: 20px; align-items: center; justify-content: space-between; }
  .org h2 { font-size: 22px; }
  .org p { margin: 0; color: var(--ink-muted); max-width: 520px; }
  .btns { display: flex; flex-wrap: wrap; gap: 10px; }
  .btn { display: inline-block; padding: 12px 18px; border-radius: 12px; font-weight: 700; text-decoration: none; border: 0; font: inherit; cursor: pointer; }
  .btn.primary { background: var(--accent-primary); color: var(--on-accent); }
  .btn.ghost { border: 2px solid var(--ink-primary); background: transparent; color: inherit; }
  footer { border-top: 1px solid var(--line); padding: 20px 0 30px; color: var(--ink-muted); font-size: 14px; margin-top: 40px; }
  .ltr { direction: ltr; unicode-bidi: isolate; display: inline-block; }
  header.top nav.links { display: flex; gap: 16px; }
  .crumbs { font-size: 14px; color: var(--ink-muted); padding: 10px 0; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .crumbs a { color: var(--accent-primary); text-decoration: none; font-weight: 600; }
  .crumbs a:hover { text-decoration: underline; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px !important; }
  .tag { font-size: 12px; font-weight: 600; padding: 2px 10px; border-radius: 99px; background: var(--bg-surface); color: var(--ink-primary); }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; }
  .chip { display: inline-flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--line); text-decoration: none; font-weight: 600; }
  .chip:hover { border-color: var(--accent-primary); }
  .chip span { font-size: 20px; }
${extraCss}
</style>
</head>`;
}

function stationList(event) {
  return event.stations.filter((st) => st.title || st.teaser || st.location);
}

/** The public page: no answers, no codes, no hints. */
/**
 * root: where the main site is from this page ("../" from its games/ folder).
 * playUrl: a link to play the game on the phone, when it's published.
 */
/**
 * gallery: the games gallery's address, for the breadcrumbs.
 * challengeOf(type): { id, icon, name } of a station's challenge, in the page's language.
 */
export function buildPublicPage(
  event,
  { organiserFile = fileNames(event).organiserFile, withOrganisers = true, root = "../", playUrl = "", gallery = "", challengeOf = () => null, pack = null } = {},
) {
  const page = { ...pageDefaults(), ...event.page };
  const w = WORDS[page.lang] || WORDS.en;
  const title = page.title || event.name;
  const cards = lines(page.cards).map((l) => parts(l, 3));
  const links = lines(page.links).map((l) => parts(l, 2)).filter(([, u]) => safeUrl(u));
  const stations = page.showStations ? stationList(event) : [];
  // The game's challenges, each once, in the order they first come.
  const kinds = [];
  for (const st of event.stations) {
    const c = challengeOf(st.type);
    if (c && !kinds.some((k) => k.id === c.id)) kinds.push(c);
  }
  const sep = page.lang === "he" ? "‹" : "›";
  const lockOf = (st) => {
    const type = st.lockType || (st.lockDigits ? "digits" : "none");
    return w.locks[type] || "";
  };
  return `${head(page, title)}
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="${esc(root)}">${w.home}</a><span class="spacer"></span>
  <nav class="links">${gallery ? `<a href="${esc(gallery)}">${w.games}</a>` : ""}<a href="${esc(root)}studio.html">${w.studio}</a></nav>
</div></header>
<div class="wrap"><nav class="crumbs" aria-label="breadcrumbs">
  <a href="${esc(root)}">${w.home}</a> ${sep}${gallery ? ` <a href="${esc(gallery)}">${w.games}</a> ${sep}` : ""} <span>${esc(title)}</span>
</nav></div>

<div class="hero"><div class="wrap">
  ${page.badge ? `<span class="badge">${esc(page.badge)}</span>` : ""}
  <h1>${esc(title)}</h1>
  ${page.lead ? `<div class="lead">${richText(page.lead)}</div>` : ""}
  ${playUrl ? `<p class="play"><a class="btn primary" href="${esc(playUrl)}">📱 ${w.play}</a></p>` : ""}
  ${lines(page.facts).length ? `<div class="facts">${lines(page.facts).map((f) => `<span class="fact">${esc(f)}</span>`).join("")}</div>` : ""}
</div></div>

<main class="wrap">
${
  cards.length
    ? `  <section>
    <h2>${w.how}</h2>
    <div class="grid">
${cards.map(([icon, h, p]) => `      <div class="card">${icon ? `<div class="icon">${esc(icon)}</div>` : ""}<h3>${esc(h)}</h3>${p ? `<p>${esc(p)}</p>` : ""}</div>`).join("\n")}
    </div>
  </section>`
    : ""
}
${
  stations.length
    ? `  <section>
    <h2>${w.stations}</h2>
    <p class="sub">${w.stationsSub}</p>
    <ol class="day">
${stations
  .map(
    (st, i) => `      <li><div class="lock"><span>${esc(st.icon || "🔒")}</span>${i + 1}</div><div>
        ${st.location ? `<span class="when">${esc(st.location)}</span>` : ""}
        <h3>${esc(st.title || w.station(i + 1))}</h3>
        ${st.teaser ? `<p>${esc(st.teaser)}</p>` : ""}
        ${(() => {
          const c = challengeOf(st.type);
          const tags = [c ? `${c.icon} ${c.name}` : "", lockOf(st)].filter(Boolean);
          return tags.length ? `<p class="tags">${tags.map((x) => `<span class="tag">${esc(x)}</span>`).join("")}</p>` : "";
        })()}
      </div></li>`,
  )
  .join("\n")}
    </ol>
  </section>`
    : ""
}
${
  kinds.length
    ? `  <section>
    <h2>${w.challenges}</h2>
    <p class="sub">${w.challengesSub}</p>
    <div class="chips">
${kinds.map((c) => `      <a class="chip" href="${esc(root)}studio.html#/${esc(c.id)}"><span>${esc(c.icon)}</span>${esc(c.name)}</a>`).join("\n")}
    </div>
  </section>`
    : ""
}
${lines(page.bring).length ? `  <section>\n    <h2>${w.bring}</h2>\n    <ul class="plain">${lines(page.bring).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>\n  </section>` : ""}
${page.safety.trim() ? `  <section><div class="note"><strong>${w.safety}</strong> ${richText(page.safety)}</div></section>` : ""}
${packSection(pack, w, page.lang, { players: true })}

  <div class="org">
    <div>
      <h2>${withOrganisers ? w.forOrganisers : w.links}</h2>
      ${withOrganisers ? `<p>${w.organisersText}</p>` : ""}
    </div>
    <div class="btns">
      ${withOrganisers ? `<a class="btn primary" href="${esc(organiserFile)}">${w.organisersButton}</a>` : ""}
${links.map(([label, url]) => `      <a class="btn ghost" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(label || url)}</a>`).join("\n")}
      <a class="btn ghost" href="${esc(root)}studio.html">${w.ownGame}</a>
    </div>
  </div>
</main>

<footer><div class="wrap">Outdoor Escape · ${esc(title)}</div></footer>
</body>
</html>
`;
}

/**
 * The organisers' page, before sealing: every station with its answer, code
 * and hints, the preparations and the timeline.
 * nameOf(type) gives a challenge's name in the page's language.
 */
// What opens a station, for the organisers: its code, or for a GPS station its place.
function codeOf(st) {
  const place = placeOf(st);
  if (!place) return st.code || "";
  const where = `📍 ${place.lat.toFixed(6)}, ${place.lon.toFixed(6)} (≤ ${place.r} m)`;
  return st.code?.trim() ? `${where} · 🔑 ${st.code.trim()}` : where;
}

export function buildOrganiserPage(event, { nameOf = () => "", publicFile = fileNames(event).publicFile, pack = null } = {}) {
  const page = { ...pageDefaults(), ...event.page };
  const w = WORDS[page.lang] || WORDS.en;
  const title = `${page.title || event.name} – ${w.orgTitle}`;
  const prep = lines(page.prep);
  const timeline = lines(page.timeline).map((l) => parts(l, 2));
  const links = lines(page.links).map((l) => parts(l, 2)).filter(([, u]) => safeUrl(u));
  const css = `
  .warn { background: color-mix(in srgb, var(--accent-primary) 12%, var(--bg-card)); border: 1px solid var(--accent-primary); border-radius: 12px; padding: 10px 14px; font-weight: 700; margin: 24px 0 0; }
  table.codes { width: 100%; border-collapse: collapse; background: var(--bg-card); border-radius: 12px; overflow: hidden; }
  table.codes th, table.codes td { border-bottom: 1px solid var(--line); padding: 8px 10px; text-align: start; vertical-align: top; }
  table.codes th { background: var(--bg-surface); font-size: 13px; }
  .code { font: 700 20px/1.2 ui-monospace, "Cascadia Mono", Menlo, monospace; color: var(--accent-primary); direction: ltr; unicode-bidi: isolate; letter-spacing: 0.08em; }
  .st { background: var(--bg-card); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; margin-bottom: 14px; break-inside: avoid; }
  .st h3 { margin: 0 0 6px; font-size: 18px; }
  .st .meta { color: var(--ink-muted); font-size: 14px; margin: 0 0 10px; }
  .st dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; margin: 0; }
  .st dt { font-weight: 700; color: var(--ink-muted); }
  .st dd { margin: 0; }
  .st dd p { margin: 0 0 6px; }
  details.hint { margin: 0 0 6px; }
  details.hint summary { cursor: pointer; color: var(--accent-secondary); font-weight: 700; }
  ul.check { list-style: none; padding: 0; margin: 0; }
  ul.check li { display: flex; gap: 8px; align-items: baseline; padding: 4px 0; }
  ol.timeline { padding-inline-start: 22px; margin: 0; }
  ol.timeline b { color: var(--accent-primary); }
  @media print {
    header.top, .no-print { display: none; }
    body { background: #fff; }
    details.hint { display: block; }
    details.hint > * { display: block; }
    section { padding-top: 18px; }
  }`;
  return `${head(page, title, css)}
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="${esc(publicFile)}">${page.lang === "he" ? "→" : "←"} ${esc(page.title || event.name)}</a><span class="spacer"></span>
  <button class="btn ghost no-print" onclick="print()" style="padding:6px 14px">🖨 ${w.print}</button>
</div></header>

<main class="wrap">
  <p class="warn">🔐 ${w.orgWarning}</p>
  <h1 style="margin-top:20px">${esc(title)}</h1>

  <section>
    <h2>${w.summary}</h2>
    <table class="codes">
      <tr><th>#</th><th>${w.station("").trim()}</th><th>${w.answer}</th><th>${w.code}</th><th>${w.opens}</th></tr>
${event.stations
  .map(
    (st, i) =>
      `      <tr><td>${i + 1}</td><td>${esc(st.title || nameOf(st.type))}</td><td>${esc(st.answer)}</td><td><span class="code">${esc(codeOf(st))}</span></td><td>${esc(st.opens)}</td></tr>`,
  )
  .join("\n")}
    </table>
  </section>

${packSection(pack, w, page.lang)}
${prep.length ? `  <section>\n    <h2>${w.prep}</h2>\n    <ul class="check">${prep.map((p) => `<li><input type="checkbox" /> <span>${esc(p)}</span></li>`).join("")}</ul>\n  </section>` : ""}
${timeline.length ? `  <section>\n    <h2>${w.timeline}</h2>\n    <ol class="timeline">${timeline.map(([a, b]) => `<li>${b ? `<b>${esc(a)}</b> · ${esc(b)}` : esc(a)}</li>`).join("")}</ol>\n  </section>` : ""}

  <section>
    <h2>${w.stations}</h2>
${event.stations
  .map((st, i) => {
    const hints = lines(st.hints);
    return `    <div class="st">
      <h3>${esc(st.icon || "🔒")} ${w.station(i + 1)}: ${esc(st.title || nameOf(st.type))}</h3>
      <p class="meta">${esc(nameOf(st.type))}${st.location ? ` · ${esc(st.location)}` : ""}</p>
      <dl>
        ${st.teaser ? `<dt>${w.challenge}</dt><dd>${esc(st.teaser)}</dd>` : ""}
        ${st.answer ? `<dt>${w.answer}</dt><dd>${esc(st.answer)}</dd>` : ""}
        ${codeOf(st) ? `<dt>${w.code}</dt><dd><span class="code">${esc(codeOf(st))}</span></dd>` : ""}
        ${st.opens ? `<dt>${w.opens}</dt><dd>${esc(st.opens)}</dd>` : ""}
        ${hints.length ? `<dt>${w.hints}</dt><dd>${hints.map((h, j) => `<details class="hint"><summary>${w.hint(j + 1)}</summary><p>${esc(h)}</p></details>`).join("")}</dd>` : ""}
        ${st.gmNotes ? `<dt>${w.gmNotes}</dt><dd>${richText(st.gmNotes)}</dd>` : ""}
      </dl>
    </div>`;
  })
  .join("\n")}
  </section>

${page.notes.trim() ? `  <section>\n    <h2>${w.notes}</h2>\n    ${richText(page.notes)}\n  </section>` : ""}
${links.length ? `  <section>\n    <h2>${w.links}</h2>\n    <ul class="plain">${links.map(([label, url]) => `<li><a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(label || url)}</a></li>`).join("")}</ul>\n  </section>` : ""}
</main>

<footer><div class="wrap"><a href="${esc(publicFile)}">${w.publicPage}</a> · Outdoor Escape</div></footer>
</body>
</html>
`;
}

/** Both files, the organisers' page sealed with the event's passphrase. */
export async function buildGameFiles(event, { nameOf } = {}) {
  const page = { ...pageDefaults(), ...event.page };
  const names = fileNames(event);
  const w = WORDS[page.lang] || WORDS.en;
  const withOrganisers = !!page.passphrase.trim();
  const files = [{ name: names.publicFile, html: buildPublicPage(event, { ...names, withOrganisers }) }];
  if (withOrganisers) {
    const plain = buildOrganiserPage(event, { nameOf, ...names });
    const sealedTitle = `${page.title || event.name} – ${w.orgTitle}`;
    files.push({ name: names.organiserFile, html: await sealedPage(plain, page.passphrase.trim(), sealedTitle) });
  }
  return files;
}

/** What's missing or risky before the pages are made. */
export function pageProblems(event) {
  const page = { ...pageDefaults(), ...event.page };
  const list = [];
  if (!page.passphrase.trim()) list.push({ level: "warning", code: "gp-no-pass" });
  else if (page.passphrase.trim().length < 6) list.push({ level: "warning", code: "gp-short-pass" });
  const missing = event.stations.map((st, i) => (codeOf(st) || st.answer ? 0 : i + 1)).filter(Boolean);
  if (missing.length) list.push({ level: "warning", code: "gp-no-answers", list: missing.join(", ") });
  // An answer or code that shows on the public page would give it away.
  const pub = [page.title, page.lead, page.badge, page.facts, page.cards, page.bring, page.safety, ...event.stations.flatMap((s) => [s.title, s.teaser, s.location])]
    .join("\n")
    .toLowerCase();
  const leaks = event.stations
    .flatMap((st, i) => [st.answer, st.code].filter((x) => x && x.trim().length >= 3 && pub.includes(x.trim().toLowerCase())).map(() => i + 1));
  if (leaks.length) list.push({ level: "warning", code: "gp-leak", list: [...new Set(leaks)].join(", ") });
  return list;
}

/**
 * The organisers' print pack: every station's captured pages, puzzles and
 * answer keys, printed through a hidden frame exactly as the studio prints them.
 * pack = { css, stations: [[{ html, w, h, role }]] }.
 */
function packSection(pack, w, lang, { players = false } = {}) {
  // The public page prints the players' pages only: no answer keys ever go there.
  const stations = (pack?.stations || []).map((st) => (players ? st.filter((s) => (s.role || "puzzle") === "puzzle") : st));
  const all = stations.flat();
  if (!pack?.css || !all.length) return "";
  const n = (role) => all.filter((s) => (s.role || "puzzle") === role).length;
  const data = { css: pack.css, dir: lang === "he" ? "rtl" : "ltr", stations };
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const keys = n("key");
  const style = `<style>.pack .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.pack .meta{color:var(--text-secondary);font-size:14px}@media print{section.pack{display:none}}</style>`;
  if (players)
    return `  <section class="pack">${style}
    <h2>${w.pack}</h2>
    <p>${w.packPlayersText}</p>
    <p class="meta">${w.packPages(all.length)}</p>
    <div class="row"><button class="btn primary" data-pack="puzzle">${w.packPrintPlayers}</button></div>
    <script type="application/json" id="pack-data">${json}</script>
    <script>${PACK_SCRIPT}</script>
  </section>`;
  return `  <section class="pack">${style}
    <h2>${w.pack}</h2>
    <p>${w.packText}</p>
    <p class="meta">${w.packCount(n("puzzle"), keys)}</p>
    <div class="row">
      <button class="btn primary" data-pack="all">${w.packAll}</button>
      ${keys ? `<button class="btn ghost" data-pack="puzzle">${w.packPuzzles}</button>
      <button class="btn ghost" data-pack="key">${w.packKeys}</button>` : ""}
    </div>
    <script type="application/json" id="pack-data">${json}</script>
    <script>${PACK_SCRIPT}</script>
  </section>`;
}

const PACK_SCRIPT = `(function () {
  var data = JSON.parse(document.getElementById("pack-data").textContent);
  function doc(role) {
    var sizes = {}, body = "";
    data.stations.forEach(function (st) {
      st.forEach(function (s) {
        if (role !== "all" && (s.role || "puzzle") !== role) return;
        var name = "p" + s.w + "x" + s.h;
        sizes[name] = "@page " + name + " { size: " + s.w + "px " + s.h + "px; margin: 0; } .one." + name + " { page: " + name + "; }";
        body += '<div class="one ' + name + '">' + s.html + "</div>";
      });
    });
    var css = String(data.css).replace(/<\\/style/gi, "<\\\\/style");
    return '<!DOCTYPE html><html dir="' + data.dir + '"><head><meta charset="utf-8"><style>' + css + "</style><style>" +
      Object.keys(sizes).map(function (k) { return sizes[k]; }).join("\\n") +
      "html,body{margin:0;background:#fff}.one{break-after:page}.one:last-child{break-after:auto}.one .sheet{box-shadow:none;margin:0}</style></head><body>" + body + "</body></html>";
  }
  document.querySelectorAll("[data-pack]").forEach(function (b) {
    b.addEventListener("click", function () {
      var old = document.getElementById("pack-frame");
      if (old) old.remove();
      var f = document.createElement("iframe");
      f.id = "pack-frame";
      f.setAttribute("aria-hidden", "true");
      f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
      f.onload = function () { setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); }, 300); };
      f.srcdoc = doc(b.dataset.pack);
      document.body.append(f);
    });
  });
})();`;
