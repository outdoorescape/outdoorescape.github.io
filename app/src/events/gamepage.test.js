import { describe, expect, it } from "vitest";
import { buildGameFiles, buildOrganiserPage, buildPublicPage, challengeLookup, fileNames, locksNeeded, pageProblems, richText, stamp } from "./gamepage.js";
import { CHALLENGES } from "../challenges.js";
import { sealedDataOf, unseal } from "./seal.js";

const event = () => ({
  id: "e1",
  name: "Desert Quest",
  stations: [
    { id: "a", type: "wordsearch", title: "The well", location: "By the lake", opens: "Pouch 1", teaser: "Find the hidden words", answer: "SPRING", code: "77746", hints: "Look at the rows\nRead what's left" },
    { id: "b", type: "crossword", title: "", location: "", opens: "", answer: "", code: "" },
  ],
  page: { lang: "en", title: "The Sandstone Cipher", lead: "A day out.\n\nSee https://example.org/a.", facts: "4 stations\n3 hours", cards: "🎒 | A bag | Everything comes with you", passphrase: "secret13", links: "Guide | https://example.org/guide\nBad | javascript:alert(1)", prep: "Charge the torch", timeline: "09:00 | Start" },
});

describe("game pages", () => {
  it("names the files from the page setting or the event", () => {
    expect(fileNames(event())).toEqual({ publicFile: "desert-quest.html", organiserFile: "desert-quest-organisers.html" });
    expect(fileNames({ name: "צופן", page: {} }).publicFile).toBe("game.html");
    expect(fileNames({ name: "x", page: { fileName: "Timna 2.html" } }).publicFile).toBe("timna-2.html");
  });

  it("keeps answers, codes and hints off the public page", () => {
    const html = buildPublicPage(event());
    expect(html).toContain("The Sandstone Cipher");
    expect(html).toContain("Find the hidden words");
    expect(html).toContain("desert-quest-organisers.html");
    expect(html).not.toContain("SPRING");
    expect(html).not.toContain("77746");
    expect(html).not.toContain("Read what's left");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('<a href="https://example.org/a" target="_blank" rel="noopener">https://example.org/a</a>.');
  });

  it("says in the footer when the game last changed, as dd/mm/YYYY HH:MM in every language", () => {
    const at = new Date(2026, 11, 2, 9, 5).getTime(); // local time, as the publisher's browser has it
    expect(stamp(at)).toBe("02/12/2026 09:05");
    expect(buildPublicPage({ ...event(), updated: at })).toContain("Last updated: \u206602/12/2026 09:05\u2069</span></div></footer>");
    expect(buildOrganiserPage({ ...event(), updated: at })).toContain("Last updated: \u206602/12/2026 09:05\u2069");
    const he = { ...event(), updated: at, page: { ...event().page, lang: "he" } };
    expect(buildPublicPage(he)).toContain("עודכן לאחרונה: \u206602/12/2026 09:05\u2069");
    // Never changed (an old event): no date.
    expect(buildPublicPage(event())).not.toContain('class="updated"');
  });

  it("makes a Spanish game's pages in Spanish, left to right", () => {
    const es = { ...event(), page: { ...event().page, lang: "es" } };
    const pub = buildPublicPage(es);
    expect(pub).toContain('<html lang="es" dir="ltr"');
    expect(pub).toContain("<h2>El juego, etapa por etapa</h2>");
    expect(pub).toContain("Cread vuestro propio juego");
    expect(pub).not.toContain("The game, stage by stage");
    const org = buildOrganiserPage(es);
    expect(org).toContain('<html lang="es" dir="ltr"');
    expect(org).toContain("Página de organizadores");
    expect(org).toContain("Pulsa para ver");
    expect(org).toContain("<th>Estación</th><th>Respuesta</th><th>Código</th>");
    expect(org).toContain("← ");
  });

  it("gives the organisers a station's opening code and its QR code, and the players neither", () => {
    const ev = { name: "G", page: { lang: "en", passphrase: "x" }, play: { id: "g1" }, stations: [{ type: "note", title: "Gate", release: true, releaseCode: "40718" }] };
    const org = buildOrganiserPage(ev);
    expect(org).toContain("40718");
    expect(org).toContain('<span class="rqr"><svg');
    expect(buildPublicPage(ev)).not.toContain("40718");
  });

  it("tells a shared link what to show", () => {
    const url = "https://outdoorescape-games.github.io/desert/";
    const html = buildPublicPage(event(), { share: { url, image: `${url}share.jpg`, description: "A desert walk & puzzles" } });
    expect(html).toContain(`<meta property="og:image" content="${url}share.jpg" />`);
    expect(html).toContain(`<meta property="og:url" content="${url}" />`);
    expect(html).toContain('<meta property="og:description" content="A desert walk &amp; puzzles" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toMatch(/<meta property="og:title" content="[^"]+" \/>/);
    // Not on a page built without it, like the organisers' page.
    expect(buildPublicPage(event())).not.toContain("og:image");
  });

  it("links to the main site and the phone game when published", () => {
    const html = buildPublicPage(event(), { root: "https://outdoorescape.github.io/", playUrl: "https://outdoorescape.github.io/play.html?g=desert" });
    expect(html).toContain('href="https://outdoorescape.github.io/studio.html"');
    expect(html).toContain('href="https://outdoorescape.github.io/play.html?g=desert"');
    expect(buildPublicPage(event())).not.toContain("play.html");
  });

  it("puts everything on the organisers' page", () => {
    const html = buildOrganiserPage(event(), { nameOf: (t) => `[${t}]` });
    for (const s of ["SPRING", "77746", "Read what&#39;s left", "Pouch 1", "Charge the torch", "[crossword]", "09:00"]) expect(html).toContain(s);
  });

  it("lays out the pages like the Timna game: facts, fonts, hidden answers and a code tester", () => {
    const ev = event();
    ev.page.facts = "";
    ev.stations[0].lockType = "digits";
    ev.stations[0].cardPlaces = "By the sign\nUnder the rock";
    ev.stations[1].lockType = "key";
    ev.stations[1].keyAt = "a";
    const pub = buildPublicPage(ev, { root: "https://main/" });
    expect(pub).toContain('href="https://main/fonts/fonts.css"');
    expect(pub).toContain("<b>2</b> stations");
    expect(pub).toContain("<b>2</b> locks");
    const org = buildOrganiserPage(ev, { nameOf: (t) => t, root: "https://main/" });
    expect(org).toContain('<span class="spoiler" title="Tap to show">SPRING</span>');
    expect(org).toContain('data-code="77746"');
    expect(org).toContain("By the sign");
    expect(org).toContain("The key waits at Station 1: The well");
    expect(org).toContain("The key for station 2 waits here");
    expect(org).toContain('href="#codes"');
    expect(org).not.toContain('href="#cards"');
  });

  it("adds a print pack when the stations' pages were captured", () => {
    expect(buildOrganiserPage(event())).not.toContain("pack-data");
    const stations = [
      [
        { html: '<div class="sheet">P1</div>', w: 794, h: 1123, role: "puzzle" },
        { html: '<div class="sheet">K1 </script><script>alert(1)</script></div>', w: 794, h: 1123, role: "key" },
      ],
      [],
    ];
    const html = buildOrganiserPage(event(), { pack: { css: ".sheet{color:red}", stations } });
    expect(html).toContain('id="pack-thumbs"');
    expect(html).toContain('href="#cards"');
    for (const s of ['data-pack="all"', 'data-pack="puzzle"', 'data-pack="key"', "1 players' pages · 1 answer-key pages"]) expect(html).toContain(s);
    const json = html.match(/<script type="application\/json" id="pack-data">([\s\S]*?)<\/script>/)[1];
    expect(json).not.toContain("<");
    expect(JSON.parse(json).stations[0][1].html).toContain("</script><script>alert(1)");
    // without answer keys, only the one button
    const only = buildOrganiserPage(event(), { pack: { css: "x", stations: [[stations[0][0]]] } });
    expect(only).not.toContain('data-pack="key"');
  });

  it("lets the public page print the players' pages, never the answer keys", () => {
    expect(buildPublicPage(event())).not.toContain("pack-data");
    const stations = [[{ html: '<div class="sheet">PUZZLE</div>', w: 794, h: 1123, role: "puzzle" }, { html: '<div class="sheet">KEYPAGE</div>', w: 794, h: 1123, role: "key" }]];
    const html = buildPublicPage(event(), { pack: { css: ".x{}", stations } });
    expect(html).toContain('data-pack="puzzle"');
    expect(html).toContain("PUZZLE");
    expect(html).not.toContain("KEYPAGE");
    expect(html).not.toContain('data-pack="key"');
  });

  it("escapes what the organisers type", () => {
    const ev = event();
    ev.page.title = "<script>alert(1)</script>";
    expect(buildPublicPage(ev)).not.toContain("<script>alert");
    expect(richText("a < b")).toBe("<p>a &lt; b</p>");
  });

  it("seals the organisers' page with the passphrase", async () => {
    const files = await buildGameFiles(event(), { nameOf: () => "" });
    expect(files.map((f) => f.name)).toEqual(["desert-quest.html", "desert-quest-organisers.html"]);
    expect(files[1].html).not.toContain("SPRING");
    expect(await unseal(sealedDataOf(files[1].html), "secret13")).toContain("SPRING");
  }, 20000);

  it("leaves the organisers' page out without a passphrase", async () => {
    const ev = event();
    ev.page.passphrase = "";
    const files = await buildGameFiles(ev);
    expect(files).toHaveLength(1);
    expect(files[0].html).not.toContain("organisers.html");
  });

  it("warns about missing answers and answers that show in public", () => {
    const ev = event();
    ev.stations[0].teaser = "The word is spring";
    const codes = pageProblems(ev).map((p) => p.code);
    expect(codes).toContain("gp-no-answers");
    expect(codes).toContain("gp-leak");
  });

  it("leaves out a station's place when it is another station's answer, and checks every answer a station takes", () => {
    const ev = event();
    ev.stations[0].answer = "Under the bed|bed";
    ev.stations[1].location = "Under the bed";
    const html = buildPublicPage(ev);
    expect(html).not.toContain("Under the bed");
    expect(pageProblems(ev).map((p) => p.code)).not.toContain("gp-leak");
    ev.page.lead = "Start by the bed";
    expect(pageProblems(ev).find((p) => p.code === "gp-leak").list).toBe("1");
  });

  it("has breadcrumbs, the game's challenges and each station's kind of lock, but no codes", () => {
    const ev = {
      name: "Trail",
      page: { lang: "en", title: "The trail" },
      stations: [
        { type: "codes", title: "Signal", teaser: "Dots", answer: "TREE", lockType: "gps", place: "29.7869, 34.9884" },
        { type: "knight", title: "Tree", teaser: "Turn", code: "N E S", lockType: "compass" },
        { type: "codes", title: "Again", teaser: "More", code: "4721", lockType: "digits", lockDigits: "4" },
      ],
    };
    const html = buildPublicPage(ev, { root: "https://main/", gallery: "https://games/", challengeOf: challengeLookup(CHALLENGES, "en") });
    expect(html).toContain('class="crumbs"');
    expect(html).toContain('<a href="https://games/">Games</a>');
    expect(html.match(/class="chip"/g)).toHaveLength(2);
    expect(html).toContain('href="https://main/studio.html#/knight"');
    expect(html).toContain("Opens at the place itself");
    expect(html).toContain("Opens with the phone");
    expect(html).toContain("Number lock");
    for (const secret of ["4721", "N E S", "TREE", "29.78"]) expect(html).not.toContain(secret);
  });

  it("links named words, and still bare addresses", () => {
    const html = richText("Read [the guidebook](https://example.org/g?a=1&b=2) and https://example.org/x.");
    expect(html).toContain('<a href="https://example.org/g?a=1&amp;b=2" target="_blank" rel="noopener">the guidebook</a>');
    expect(html).toContain('<a href="https://example.org/x" target="_blank" rel="noopener">https://example.org/x</a>.');
    expect(richText("[x](javascript:alert(1))")).not.toContain("<a");
  });

  it("opens 'how it works' with the page's own line, or the usual one", () => {
    expect(buildPublicPage(event())).toContain('<p class="sub">What awaits you');
    const ev = event();
    ev.page.howSub = "Nothing is hidden out there.";
    expect(buildPublicPage(ev)).toContain('<p class="sub">Nothing is hidden out there.</p>');
  });

  it("says what the organisers' page holds", () => {
    const html = buildPublicPage(event());
    expect(html).toContain("page has the answers and codes, hints, every card to print, a preparations checklist and a timeline.");
    expect(html).not.toContain("where each key waits");
    const ev = event();
    ev.page.orgText = "Ask Dana for the passphrase.";
    expect(buildPublicPage(ev)).toContain("<p>Ask Dana for the passphrase.</p>");
  });

  it("counts the ticked preparations and keeps them", () => {
    const html = buildOrganiserPage(event());
    expect(html).toContain('id="check-count"');
    expect(html).toContain('id="check-reset"');
    expect(html).toContain("oe-check:");
  });

  it("needs no answer for a station opened with a key", () => {
    const ev = event();
    ev.stations[1].lockType = "key";
    expect(pageProblems(ev).map((p) => p.code)).not.toContain("gp-no-answers");
  });

  it("lists the locks to get and set, kind by kind", () => {
    const ev = event();
    ev.stations = [
      { id: "a", type: "x", title: "One", lockType: "digits", lockDigits: "4", code: "1234", opens: "Box 1" },
      { id: "b", type: "x", title: "Two", lockType: "digits", code: "567" },
      { id: "c", type: "x", title: "Three", lockType: "digits", lockDigits: "4", code: "9999" },
      { id: "d", type: "x", title: "Four", lockType: "letters", code: "OAK" },
      { id: "e", type: "x", title: "End", lockType: "key", keyAt: "c", opens: "The chest" },
      { id: "f", type: "x", title: "Free", lockType: "gps" },
    ];
    const { locks, kinds } = locksNeeded(ev);
    expect(locks.map((l) => l.n)).toEqual([1, 2, 3, 4, 5]);
    expect(kinds).toEqual([
      { type: "digits", size: 4, count: 2 },
      { type: "digits", size: 3, count: 1 },
      { type: "letters", size: 3, count: 1 },
      { type: "key", size: 0, count: 1 },
    ]);
    expect(locks[4].keyFrom).toBe(2);
    const html = buildOrganiserPage(ev);
    expect(html).toContain("2 × 🔢 4-digit lock");
    expect(html).toContain("1 × 🗝️ Key lock");
    expect(html).toContain("Station 5: End · locks The chest · the key waits at Station 3: Three");
    expect(html).toContain("0 / 8 done"); // 5 locks, boxes to lock, a phone for the GPS station, the one preparation
    expect(html).toContain("What to get and bring");
    expect(html).toContain("5 boxes or pouches that can be locked");
    expect(buildPublicPage(ev)).toContain("a list of the locks");
  });

  it("lets the organisers flash a Morse station from their phone, and only them", () => {
    const ev = event();
    ev.stations[0] = { id: "m", type: "codes", title: "Signals", answer: "SOS" };
    const settingsOf = (st) => (st.id === "m" ? { code: "morse", message: "SOS" } : {});
    const org = buildOrganiserPage(ev, { settingsOf });
    expect(org).toContain('class="btn ghost small morse-flash"');
    expect(org).toContain("[[&quot;...&quot;,&quot;---&quot;,&quot;...&quot;]]");
    expect(org).toContain("function morseFlasher");
    // Another code than Morse: nothing to flash.
    expect(buildOrganiserPage(ev, { settingsOf: () => ({ code: "braille", message: "SOS" }) })).not.toContain('class="btn ghost small morse-flash"');
    expect(buildPublicPage(ev)).not.toContain("morse-flash");
  });

  it("counts a lock taken over from an earlier box once", () => {
    const ev = event();
    ev.stations = [
      { id: "a", type: "x", title: "One", lockType: "digits", lockDigits: "4", code: "1234", opens: "Pouch 1" },
      { id: "b", type: "x", title: "Two", lockType: "digits", lockDigits: "3", code: "567" },
      { id: "c", type: "x", title: "Three", lockType: "digits", lockDigits: "4", code: "9999", lockFrom: "a", opens: "Pouch 3" },
      { id: "d", type: "x", title: "Four", lockType: "letters", code: "OAK", lockFrom: "b" }, // another kind: a new lock
    ];
    const { locks, kinds } = locksNeeded(ev);
    expect(locks.map((l) => l.reuse)).toEqual([-1, -1, 0, -1]);
    expect(kinds).toEqual([
      { type: "digits", size: 4, count: 1 },
      { type: "digits", size: 3, count: 1 },
      { type: "letters", size: 3, count: 1 },
    ]);
    const html = buildOrganiserPage(ev);
    expect(html).toContain("Station 3: Three · locks Pouch 3 · the same lock as Station 1: One, reset once that one is open");
  });

  it("prints the game day's sheet and the box labels from the organisers' page only", () => {
    const stations = [[{ html: '<div class="sheet">P1</div>', w: 794, h: 1123, role: "puzzle" }]];
    const extras = { day: [{ html: '<div class="sheet">DAYSHEET</div>', w: 1123, h: 794, role: "key" }], labels: [] };
    const org = buildOrganiserPage(event(), { pack: { css: "x", stations, extras } });
    expect(org).toContain('data-pack="day"');
    expect(org).not.toContain('data-pack="labels"'); // no labels captured: no button
    expect(org).toContain("DAYSHEET");
    const pub = buildPublicPage(event(), { pack: { css: "x", stations, extras } });
    expect(pub).not.toContain("DAYSHEET");
    expect(pub).not.toContain('data-pack="day"');
  });

  it("sums up the playtests on the organisers' page, and nowhere else", () => {
    const ev = event();
    expect(buildOrganiserPage(ev)).not.toContain('id="playtests"');
    ev.playtests = [
      { at: 1, total: 900, s: [[300, 1, 2], [600, 0, 0]] },
      { at: 2, total: 1100, s: [[500, 2, 0], [600, 1, 1]] },
    ];
    const org = buildOrganiserPage(ev);
    expect(org).toContain('id="playtests"');
    expect(org).toContain("2 playtests");
    expect(org).toContain("<td>6:40</td>"); // station 1: the median of 5:00 and 8:20
    expect(org).toContain("🐢 slowest");
    expect(org).toContain("<b>16:40</b>");
    // Only the game's length goes public (see below): never the stations' times.
    const pub = buildPublicPage(ev);
    expect(pub).not.toContain('id="playtests"');
    expect(pub).not.toContain("6:40");
  });

  it("lists what to get and bring, with the details from the stations' settings", () => {
    const ev = event();
    ev.stations = [{ id: "g", type: "guidebook", title: "Q" }, { id: "w", type: "wheel", title: "W" }];
    const html = buildOrganiserPage(ev, { settingsOf: (st) => (st.id === "g" ? { book: "The park map" } : {}) });
    expect(html).toContain("The park map (the questions are about it) · station 1");
    expect(html).toContain("Scissors · station 2");
    expect(html).toContain("A split pin");
    expect(buildPublicPage(ev)).toContain("a shopping list");
  });

  it("tells the game's length from its playtests, unless asked not to", () => {
    const ev = event();
    expect(buildPublicPage(ev)).not.toContain("⏱️");
    ev.playtests = [{ at: 1, total: 4700, s: [[300, 0, 0], [500, 0, 0], [400, 0, 0], [1600, 3, 2]] }];
    ev.stations = [...ev.stations, { id: "c", type: "x" }, { id: "d", type: "x", title: "Slow" }];
    expect(buildPublicPage(ev)).toContain("⏱️ about <b>1</b> h 20 min (from 1 playtest)");
    expect(buildOrganiserPage(ev)).toContain("worth another hint");
    ev.page.showLength = false;
    expect(buildPublicPage(ev)).not.toContain("⏱️");
  });
});
