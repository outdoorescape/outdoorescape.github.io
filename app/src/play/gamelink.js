// A game that lives in a link. The event is packed (compressed, then base64)
// into the part of the address after "#", which browsers never send to a
// server, and opened by play.html on the players' phones.
//
// Each station's content is locked with the answer or code of the station
// before it (the first with an optional start code), and what a station
// reveals once solved (what it opens, where to go next) is locked with its
// own answer. So the page holds no answers, and the phone checks an answer
// simply by trying to open the next lock with it.
//
// The same locked stations travel two ways: all in one link, or one per QR
// code to stick at each station (then the link holds only the first).
import { HAS_CODE, symbols } from "../locks/locks.js";
import { hintRule } from "./hinttime.js";
import { pictureChoices } from "./pickpics.js";
import { storyText } from "../events/stories.js";
import { DEFAULT_MESSAGE as MORSE_EXAMPLE, encode } from "../tools/codes/codes.js";
import { DEFAULT_MESSAGE as GRID_EXAMPLE, phoneMask, planCamGrille } from "../tools/camgrille/camgrille.js";
import { planWheel } from "../tools/wheel/wheel.js";
import { overlayOf, pentominoOf, scytaleOf, sliderOf, tangramOf } from "./phonePuzzles.js";
import { huntOk, planHunt } from "../tools/taghunt/taghunt.js";
import { tagHuntDefaults } from "../tools/taghunt/defaults.js";
import "../tools/taghunt/messages.js";
import { tIn } from "../i18n.js";
import { DEFAULT_RADIUS, gridFor, parseLatLon, placeSecrets } from "../locks/geo.js";
import { nextOnRoute, openerOf, warmUps } from "./route.js";
export { eventLabels, keyStation, nextOnRoute, openerOf, ownerOf, stationLabels, warmUps } from "./route.js";

const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;
const ITER = 60000;

// --- Bytes, text, compression -------------------------------------------------

export function toB64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromB64url(text) {
  const s = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
}
async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const deflate = (bytes) => pipe(bytes, new CompressionStream("deflate-raw"));
const inflate = (bytes) => pipe(bytes, new DecompressionStream("deflate-raw"));

export const packJson = async (obj) => toB64url(await deflate(enc.encode(JSON.stringify(obj))));
export const unpackJson = async (text) => JSON.parse(dec.decode(await inflate(fromB64url(text))));

// --- Answers ------------------------------------------------------------------

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
/** An answer as compared: no niqqud, spaces or punctuation; final letters regular; lower case. */
export function normAnswer(text) {
  return [...String(text ?? "").normalize("NFKD").replace(/[\u0591-\u05C7\u0300-\u036f]/g, "").toLowerCase()]
    .map((c) => FINALS[c] || c)
    .filter((c) => /[\p{L}\p{N}]/u.test(c))
    .join("");
}
/** A station's answers: several can be accepted, separated by "|". */
export const answersOf = (text) => [...new Set(String(text ?? "").split("|").map(normAnswer).filter(Boolean))];
/**
 * What to try for what the players typed: all of it first, then every run of
 * its words, longest first. Players often type the whole decoded message
 * ("look under the acacia") where the answer is part of it ("under the
 * acacia"). Each try costs a key derivation, so at most `max` of them.
 */
export function answerTries(text, max = 36) {
  const words = String(text ?? "").split(/[\s,.;:!?"'()\-–—]+/).map(normAnswer).filter(Boolean);
  const out = new Set([normAnswer(text)].filter(Boolean));
  for (let len = words.length; len >= 1 && out.size < max; len--) {
    for (let at = 0; at + len <= words.length && out.size < max; at++) out.add(words.slice(at, at + len).join(""));
  }
  return [...out];
}
/** A lock code as compared (arrows kept for directional locks). */
export const normCode = (code, type) => symbols(code, type).join("").toLowerCase();

/** Where a key lock's key waits: the index of the station whose box holds it, or −1. */
export const keyHolder = (stations, st) => (st.keyAt ? stations.findIndex((x) => x.id === st.keyAt) : -1);

/** The stations whose keys wait in this station's box, as numbers from 1. */
export const keysIn = (stations, st) =>
  stations.flatMap((x, k) => ((x.lockType || "none") === "key" && x.keyAt === st.id && x !== st ? [k + 1] : []));

/** Where a GPS station is: { lat, lon, r }, or null. */
export function placeOf(st) {
  const lock = st?.lockType || (st?.lockDigits ? "digits" : "none");
  const p = lock === "gps" && parseLatLon(st.place);
  return p ? { ...p, r: parseInt(st.radius, 10) || DEFAULT_RADIUS } : null;
}

/**
 * Where a station's challenge waits, when the organisers chose "opens when
 * the players get there": { lat, lon, r }, or null.
 */
export function arrivalOf(st) {
  const p = st?.arrive && parseLatLon(st.arriveAt);
  return p ? { ...p, r: parseInt(st.arriveRadius, 10) || DEFAULT_RADIUS } : null;
}
/** The salt of the inner box a station's challenge waits in until the players arrive. */
export const arriveSalt = (gameId, i) => `${gameId}/${i}/here`;

// --- Opened by the organisers -------------------------------------------------
// A station can wait for the organisers: its challenge is in an inner box that
// a short code opens. They read the code out, or hang its QR code at the
// place for the players to scan (the QR's link carries the code).

/** A new code for a station that the organisers open: 5 digits. */
export function newReleaseCode() {
  const n = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 100000;
  return String(n).padStart(5, "0");
}
/** The station's code, when the organisers open it, or "". */
export const releaseOf = (st) => (st?.release && !st.arrive ? String(st.releaseCode || "").replace(/\D/g, "") : "");
export const releaseSalt = (gameId, i) => `${gameId}/${i}/open`;
/** The link in a station's QR code: the phone opens that station with it. */
export const releaseLink = (base, gameId, i, code) => `${base}#open=${gameId}.${i + 1}.${code}`;
/**
 * The tags already in place (ones we didn't write) that open a station
 * hidden in NFC: the secrets made from their serial numbers.
 */
export const tagsOf = (st) => (st?.nfc ? (st.nfcTags || []).map((t) => t.key).filter(Boolean) : []);
// --- A tag hunt (tools/taghunt): each piece of the code in a tag of its own.
/** A new code for a piece's tag: 6 digits. */
export function newPieceCode() {
  const n = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(n).padStart(6, "0");
}
export const pieceSalt = (gameId, i, k) => `${gameId}/${i}/piece/${k}`;
// A piece holds one character: quick keys are enough (and many get tried at each touch).
export const PIECE_ITER = 4000;
/** The link a piece's tag holds: the phone shows that piece with it. */
export const pieceLink = (base, gameId, i, k, code) => `${base}#piece=${gameId}.${i + 1}.${k + 1}.${code}`;
/** Read a #piece= link: { id, i, k, code } or null. */
export function readPiece(hash) {
  const m = /^#?piece=([\w-]+)\.(\d+)\.(\d+)\.(\d+)$/.exec(hash || "");
  return m ? { id: m[1], i: parseInt(m[2], 10) - 1, k: parseInt(m[3], 10) - 1, code: m[4] } : null;
}
/** The tags of a tag hunt's pieces, by piece: { code, tags: [{ key, label }] }. */
export const huntTagsOf = (st) => (Array.isArray(st?.tagHunt?.pieces) ? st.tagHunt.pieces : []);

/**
 * A tag hunt on the phone, or null: { r: what to do, m: the signs in the
 * code's order, p: each piece's box (opened by its tag's code, or by the
 * serial number of a tag already in place; "" when it has no tag yet), nt:
 * some piece is a tag already in place }. In the studio's preview, dm: the
 * pieces themselves, to try it without tags.
 */
export async function huntOf(st, settingsOf, { id = "", i = 0, lang = "he" } = {}) {
  if (st.type !== "tag-hunt") return null;
  const s = { ...tagHuntDefaults(lang), ...(settingsOf(st) || {}) };
  if (s.phone === false) return null;
  const plan = planHunt(s);
  if (!huntOk(plan)) return null;
  const own = huntTagsOf(st);
  const p = await Promise.all(
    plan.pieces.map(async (pc) => {
      const secrets = [own[pc.k]?.code, ...(own[pc.k]?.tags || []).map((t) => t.key)].filter(Boolean);
      return secrets.length ? lockBox({ v: pc.value }, secrets, pieceSalt(id, i, pc.k), PIECE_ITER) : "";
    }),
  );
  const code = lang === "en" || lang === "es" ? lang : "he";
  const out = {
    t: String(s.title || "").trim() || tIn(code, "th.sheet.title"),
    r: `${tIn(code, "th.sheet.rulesTags")} ${tIn(code, "th.sheet.order")}`,
    m: plan.pieces.map((pc) => pc.mark),
    p,
  };
  if (own.some((o) => o?.tags?.length)) out.nt = 1;
  if (st.id === "preview") out.dm = plan.pieces.map((pc) => pc.value);
  return out;
}

/** Read an #open= link: { id, i, code } or null. */
export function readRelease(hash) {
  const m = /^#?open=([\w-]+)\.(\d+)\.(\d+)$/.exec(hash || "");
  return m ? { id: m[1], i: parseInt(m[2], 10) - 1, code: m[3] } : null;
}

/**
 * The secrets that open what follows a station: its answer, its code, and
 * for a GPS station each square of the map around its place. A GPS station
 * with a backup code (its code field) opens with that and the place only:
 * its answer just tells the players they decoded the place right, so typing
 * it can't save them the walk.
 */
export function secretsOf(st) {
  const lock = st?.lockType || (st?.lockDigits ? "digits" : "none");
  const backup = lock === "gps" && normAnswer(st?.code);
  const list = backup ? [backup] : [...answersOf(st?.answer), lock === "gps" ? "" : normCode(st?.code, lock)].filter(Boolean);
  const place = placeOf(st);
  if (place) list.push(...placeSecrets(place));
  return list.length ? [...new Set(list)] : [""];
}

// --- Locked boxes -------------------------------------------------------------
// A box: [n][n × (iv 12 + wrapped key 48)][iv 12][data]. The data is locked
// with a random key, and that key is wrapped once for each accepted secret.

// iter: how slow a key is to make, so guessing takes long. Only a studio
// try-out (whose answers are on screen anyway) makes them quick.
async function keyFrom(secret, salt, iter = ITER) {
  const base = await subtle().importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", salt: enc.encode(salt), iterations: iter || ITER, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const lockBoxWith = (...a) => lockBox(...a);
const rand = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export async function lockBox(obj, secrets, salt, iter = ITER) {
  const raw = rand(32);
  const key = await subtle().importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const iv = rand(12);
  const data = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, await deflate(enc.encode(JSON.stringify(obj)))));
  const parts = [Uint8Array.of(secrets.length)];
  // The keys are slow to make on purpose, so they're made side by side.
  const wraps = await Promise.all(
    secrets.map(async (secret) => {
      const wrapIv = rand(12);
      return [wrapIv, new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: wrapIv }, await keyFrom(secret, salt, iter), raw))];
    }),
  );
  for (const w of wraps) parts.push(...w);
  parts.push(iv, data);
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) out.set(p, at), (at += p.length);
  return toB64url(out);
}

/** Open a box with what the players typed; null when it doesn't fit. */
export async function openBox(box, secret, salt, iter = ITER) {
  const bytes = fromB64url(box);
  const n = bytes[0];
  const wrapKey = await keyFrom(secret, salt, iter);
  for (let i = 0; i < n; i++) {
    const at = 1 + i * 60;
    try {
      const raw = await subtle().decrypt({ name: "AES-GCM", iv: bytes.subarray(at, at + 12) }, wrapKey, bytes.subarray(at + 12, at + 60));
      const key = await subtle().importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
      const start = 1 + n * 60;
      const plain = await subtle().decrypt({ name: "AES-GCM", iv: bytes.subarray(start, start + 12) }, key, bytes.subarray(start + 12));
      return JSON.parse(dec.decode(await inflate(new Uint8Array(plain))));
    } catch {
      // not this secret
    }
  }
  return null;
}

// The salt names the station whose answer is asked for (0 = the start code).
export const saltFor = (gameId, k) => `${gameId}/${k}`;

// --- Building a game ----------------------------------------------------------

const newGameId = () => toB64url(rand(6));

/** A Morse station's message as signals per word ([[".-", ...], ...]), or null. */
// A station whose editor was never changed has nothing saved: it prints its
// example message, so the phone uses that too.
const example = (msgs, lang) => ({ message: msgs[lang] || (lang === "he" ? msgs.he : msgs.en) || msgs.he });

export function morseOf(st, settingsOf, lang = "he") {
  if (st.type !== "codes") return null;
  const s = { ...example(MORSE_EXAMPLE, lang), ...(settingsOf(st) || {}) };
  if ((s.code || "morse") !== "morse" || !String(s.message || "").trim()) return null;
  const words = encode(s.message, "morse").words.map((w) => w.map((l) => l.sym));
  return words.length ? words : null;
}

/**
 * What the phone's camera adds to a station, or null: { k: "r" } shows the
 * camera through a red filter (the red filter message); { k: "g", n, w } a
 * mask with windows over a letter grid poster (the camera grille).
 */
export function cameraOf(st, settingsOf, lang = "he") {
  if (st.type === "red-filter") return (settingsOf(st) || {}).phone ? { k: "r" } : null;
  if (st.type !== "camera-grille") return null;
  const plan = planCamGrille({ ...example(GRID_EXAMPLE, lang), ...(settingsOf(st) || {}) });
  return plan.problems.length ? null : phoneMask(plan);
}

/**
 * A cipher wheel station on the phone, when the organisers chose it, or
 * null: the two rings to turn, the
 * encrypted message and the card's clue. { a: the alphabet, c: the cipher,
 * r: right to left, p: [outer, inner] (the letter pair clue) or n: the shift
 * (the number clue), x: the organisers' own clue }.
 */
export function wheelOf(st, settingsOf) {
  if (st.type !== "wheel") return null;
  const s = settingsOf(st) || {};
  if (!s.phone) return null; // chosen in the challenge: otherwise its printed pages
  const plan = planWheel({ ...s, seed: Math.max(1, parseInt(s.seed, 10) || 1) });
  if (plan.problems?.some((p) => p.level === "error")) return null;
  const out = { a: plan.alphabet.join(""), c: plan.cipher, r: plan.rtl ? 1 : 0 };
  const clue = s.clue || "pair";
  if (clue === "pair") out.p = [plan.clue.outer, plan.clue.inner];
  else if (clue === "number") out.n = plan.shift;
  if (String(s.clueText || "").trim()) out.x = s.clueText.trim();
  return out;
}

const lockTypeOf = (st) => st.lockType || (parseInt(st.lockDigits, 10) ? "digits" : "none");

/**
 * A lock taken off an earlier station's box and set to a new code:
 * { re: { n, ti } } naming that station (and its size, if this one has none).
 */
function reusedLock(stations, i, lock, nameOf) {
  const st = stations[i];
  if (!st.lockFrom) return {};
  const j = stations.findIndex((x) => x.id === st.lockFrom);
  if (j < 0 || j >= i || lockTypeOf(stations[j]) !== lock) return {};
  const from = stations[j];
  const out = { re: { n: j + 1, ti: from.title || nameOf(from.type) } };
  if (!parseInt(st.lockDigits, 10) && parseInt(from.lockDigits, 10)) out.n = parseInt(from.lockDigits, 10);
  return out;
}

/**
 * A phone card's drawings ({ fig: name }), taken from the station's printed
 * pages as copied (sheet.figs, see events/capture.js): { fig: { html, w, h } }.
 * Null when one is missing (the pages weren't copied): the phone shows the
 * pages then.
 */
/**
 * What a station shows on the phone's screen in place of its printed pages,
 * when its version for the screen was chosen: one of { cm } the camera's
 * filter or mask, { th } a tag hunt, { cw } a cipher wheel to turn, { ov } two transparencies to
 * slide, { sc } a strip to wind on a rod, { pt } pentominoes to fit, { tg } tangram pieces to fit, { sl } a
 * slider decoder's strip to slide, { pc } a
 * card; or {} for the printed pages. The phone game and the studio's "play it
 * here" both take it from here. sheets: the station's printed pages, with
 * the drawings a card borrows (figs).
 */
export async function screenOf(st, settingsOf, { lang = "he", camLang = lang, sheets = [], raster, id = "", i = 0 } = {}) {
  // A tag hunt: the pieces come from tags, found with the phone.
  const th = await huntOf(st, settingsOf, { id, i, lang });
  if (th) return { th };
  const cm = cameraOf(st, settingsOf, camLang);
  if (cm) return { cm };
  // A cipher wheel: the rings turn on the phone, so no discs to cut out.
  const cw = wheelOf(st, settingsOf);
  if (cw) return { cw };
  // Two transparencies to slide, a strip to wind on a rod, pieces to fit:
  // handled on the phone, so not their printed sheets.
  const ov = await overlayOf(st, settingsOf, raster);
  if (ov) return { ov };
  const sc = scytaleOf(st, settingsOf);
  if (sc) return { sc };
  const pt = pentominoOf(st, settingsOf);
  if (pt) return { pt };
  const tg = tangramOf(st, settingsOf);
  if (tg) return { tg };
  const sl = sliderOf(st, settingsOf);
  if (sl) return { sl };
  // Loaded here: tools/phoneCards.js imports this module.
  const { phoneCardOf } = await import("../tools/phoneCards.js");
  const pc = withFigures(phoneCardOf(st, settingsOf(st), lang), sheets);
  return pc ? { pc } : {};
}

export function withFigures(card, sheets) {
  if (!card) return null;
  if (!card.b.some((b) => typeof b.fig === "string")) return card;
  const figs = Object.assign({}, ...(sheets || []).map((s) => s.figs || {}));
  const b = [];
  for (const blk of card.b) {
    if (typeof blk.fig !== "string") b.push(blk);
    else if (figs[blk.fig]) b.push({ ...blk, fig: figs[blk.fig] });
    else return null;
  }
  return { ...card, b };
}


/**
 * The phone game of an event: { id, meta, boxes } where boxes[i] is station
 * i's locked content. event.play holds { id, intro, finale, startCode }.
 * sheets[i], when given, are station i's puzzle pages ([{ html, w, h }]),
 * locked in its box with the rest (published games only: links stay short).
 * settingsOf(station): its tool's settings, for what the phone can do with
 * them (a Morse station's signals, to flash).
 */
export async function buildPlay(event, { nameOf = () => "", sheets = [], settingsOf = () => ({}), iter = ITER, raster, photos = [] } = {}) {
  const play = event.play || {};
  const page = event.page || {};
  const id = play.id || newGameId();
  const stations = event.stations;
  const meta = {
    v: 1,
    id,
    t: page.title || event.name,
    l: page.lang || "he",
    th: page.theme || "sandstone",
    // A story chosen for the game opens it, so the phone reads it aloud.
    in: (event.story && storyText(event.story, page.lang || "he")) || play.intro || page.lead || "",
    n: stations.length,
  };
  const ha = hintRule(play);
  if (ha) meta.ha = ha;
  if (iter !== ITER) meta.it = iter; // the phone makes its keys the same way
  // The photos the pages link to, so the phone can keep them for playing offline.
  if (photos.length) meta.ph = photos;
  // A station whose editor was never opened has at most its phone choice
  // saved: what it starts with fills in the rest, as on its printed pages.
  const { withDefaults } = await import("../tools/toolDefaults.js");
  const saved = settingsOf;
  settingsOf = (st) => withDefaults(st.type, saved(st), meta.l);
  const lockBox = (obj, secrets, salt) => lockBoxWith(obj, secrets, salt, iter);
  const startSecrets = play.startCode?.trim() ? [normAnswer(play.startCode)] : [""];
  // A station whose answer is a picture: pictures to tap, and the right
  // one's name opens what follows too.
  const picks = stations.map((st) => pictureChoices(st, settingsOf(st), meta.l));
  const secretsAt = stations.map((st, k) => {
    const list = [...secretsOf(st).filter(Boolean), ...(picks[k] ? [normAnswer(picks[k].name)] : [])];
    return list.length ? [...new Set(list)] : [""];
  });
  // Challenges with a version made for the phone's screen (tools/phoneCards.js):
  // loaded only here, in the studio, so the phone game doesn't carry them.
  const { phoneChoice } = await import("../tools/phoneCards.js");
  // Two transparencies: the message is drawn (in the studio) for the phone.
  if (!raster && typeof document !== "undefined" && stations.some((st) => st.type === "overlay"))
    raster = (await import("../print/rasterize.js")).rasterizeText;
  // Warm-ups (warmUps): stations beside the route, opened together with
  // their main station (ownerOf), that open nothing; the chain passes them by.
  const warm = warmUps(stations);
  if (warm.length) meta.wu = warm;
  // Each station's box stands alone, so they're all made at once.
  const bare = [];
  const boxes = await Promise.all(stations.map(async (st, i) => {
    const isWarm = warm.includes(i);
    const nextAt = isWarm ? -1 : nextOnRoute(stations.length, warm, i);
    const next = nextAt >= 0 ? stations[nextAt] : null;
    const lock = lockTypeOf(st);
    const after = isWarm
      ? { o: st.opens || "", nx: null, f: "", w: 1 }
      : {
          o: st.opens || "",
          nx: next ? { ti: next.title || nameOf(next.type), wh: next.location || "" } : null,
          f: next ? null : play.finale || "",
        };
    // Keys for later stations' locks that wait in this station's box.
    const keys = keysIn(stations, st);
    if (keys.length) after.k = keys;
    const content = {
      i,
      ti: st.title || nameOf(st.type),
      ic: st.icon || "",
      wh: st.location || "",
      tx: st.playText || st.teaser || "",
      h: String(st.hints || "").split("\n").map((h) => h.trim()).filter(Boolean),
      lk: lock !== "none" ? { t: lock, n: parseInt(st.lockDigits, 10) || 0, ...reusedLock(stations, i, lock, nameOf) } : null,
      // A GPS station: the grid the phone reads its square from (never the place).
      gp: placeOf(st) ? gridFor(placeOf(st)) : null,
      // What the phone asks for: the code on the lock, the answer, or both.
      cd: !!normCode(st.code, lock) && HAS_CODE.has(lock),
      an: answersOf(st.answer).length > 0 || !!picks[i],
      a: await lockBox(after, secretsAt[i], saltFor(id, i + 1)),
    };
    // Something to look at through the camera: the filter, or the mask. Its
    // page is on a wall out there, so the phone doesn't show it too.
    const screen = await screenOf(st, settingsOf, { lang: meta.l, camLang: page.lang || "he", sheets: sheets[i], raster, id, i });
    Object.assign(content, screen);
    if (!Object.keys(screen).length && sheets[i]?.length) content.sh = sheets[i].map(({ figs, ...sheet }) => sheet);
    // Played on the phone, so not printed, yet nothing to show: a card whose
    // drawings come from the printed pages, in a game built without them.
    if (!Object.keys(screen).length && !content.sh && phoneChoice(st, saved(st), meta.l) === "phone") bare.push(i);
    if (picks[i]) content.pk = picks[i].choices;
    // A Morse station: its signals (not the letters), so the phone can flash them.
    const mo = morseOf(st, settingsOf, page.lang || "he");
    if (mo) content.mo = mo;
    // A key lock: which station's box held its key.
    const holder = lock === "key" ? keyHolder(stations, st) : -1;
    if (holder >= 0 && holder < i) content.ky = { n: holder + 1, ti: stations[holder].title || nameOf(stations[holder].type) };
    // Hot and cold, when the organisers chose it: the place itself, so the
    // phone can say warmer or colder. Only inside this station's own box.
    const place = placeOf(st);
    if (place && st.hotCold) content.hc = { la: +place.lat.toFixed(5), lo: +place.lon.toFixed(5), r: place.r };
    // A GPS station with a backup code: its answer is checked, not used as a key.
    if (lock === "gps" && normAnswer(st.code) && answersOf(st.answer).length)
      content.ah = await Promise.all(answersOf(st.answer).map((a) => answerCheck(a, saltFor(id, i))));
    // Opened by the answer of the last station on the route before it.
    const by = openerOf(stations.length, warm, i);
    const secrets = by < 0 ? startSecrets : secretsAt[by];
    // Opens on arrival: the station's box holds only where to go (and, if
    // the organisers let the phone show the way, the place), and the
    // challenge in a box of its own that only being there opens.
    const arrive = arrivalOf(st);
    const release = releaseOf(st);
    const box = release
      ? { i, ti: content.ti, ic: content.ic, wh: content.wh, rl: 1, ...(st.nfc ? { nf: 1, ...(tagsOf(st).length ? { nt: 1 } : {}) } : {}), in: await lockBox(content, [release, ...tagsOf(st)], releaseSalt(id, i)) }
      : arrive
      ? {
          i,
          ti: content.ti,
          ic: content.ic,
          wh: content.wh,
          ar: { g: gridFor(arrive), ...(st.arriveShow !== false ? { p: { la: +arrive.lat.toFixed(5), lo: +arrive.lon.toFixed(5), r: arrive.r } } : {}) },
          in: await lockBox(content, placeSecrets(arrive), arriveSalt(id, i)),
        }
      : content;
    return lockBox(box, secrets, saltFor(id, i));
  }));
  // bare: stations played on the phone that it can't show (see above).
  return { id, meta, boxes, needsStart: startSecrets[0] !== "", bare: bare.sort((a, b) => a - b) };
}

/**
 * A GPS station's answer as the phone checks it: a short fingerprint that
 * says "right, now go there" and opens nothing.
 */
export async function answerCheck(answer, salt) {
  const bytes = new Uint8Array(await subtle().digest("SHA-256", enc.encode(`${salt}|${normAnswer(answer)}`)));
  return [...bytes.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Where play.html is, next to the studio. */
export const playBase = () => new URL("play.html", location.href).href.split("#")[0];

// Links carry bytes, not text inside text: [meta length (2)][meta, deflated]
// then each box as [length (2)][bytes]. That keeps QR codes small.
async function packLink(meta, boxes) {
  const m = await deflate(enc.encode(JSON.stringify(meta)));
  const parts = [Uint8Array.of(m.length >> 8, m.length & 255), m];
  for (const box of boxes) {
    const b = fromB64url(box);
    parts.push(Uint8Array.of(b.length >> 8, b.length & 255), b);
  }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) out.set(p, at), (at += p.length);
  return toB64url(out);
}
async function unpackLink(text) {
  const bytes = fromB64url(text);
  const len = (at) => (bytes[at] << 8) | bytes[at + 1];
  let at = 2 + len(0);
  const meta = JSON.parse(dec.decode(await inflate(bytes.subarray(2, at))));
  const boxes = [];
  while (at < bytes.length) {
    const n = len(at);
    boxes.push(toB64url(bytes.subarray(at + 2, at + 2 + n)));
    at += 2 + n;
  }
  return { meta, boxes };
}

/** The link that holds the whole game. */
export async function gameLink(base, built) {
  return `${base}#g=${await packLink(built.meta, built.boxes)}`;
}
/**
 * A studio try-out that opens on any phone: the game and the tester's notes
 * in the address (?try=<id>#t=...), without the puzzle pages (too big).
 */
export async function tryLink(base, id, built, test) {
  return `${base}?try=${encodeURIComponent(id)}#t=${await packLink({ ...built.meta, tn: test }, built.boxes)}`;
}
/** The link for one station's QR code: just that station, plus the game's name. */
export async function stationLink(base, built, i) {
  const { id, t, l, th, n, wu } = built.meta;
  // The warm-ups too, so a phone that only scans stations names and opens them right.
  return `${base}#q=${await packLink({ id, t, l, th, n, i, ...(wu ? { wu } : {}) }, [built.boxes[i]])}`;
}
/** The start link for QR mode: the game with only its first station. */
export async function startLink(base, built) {
  return `${base}#g=${await packLink({ ...built.meta, qr: 1 }, [built.boxes[0]])}`;
}

/** Read a link's hash: { kind: "game", data: meta + s } or { kind: "station", data: meta + p }. */
export async function readHash(hash) {
  const m = /^#?(g|q|t)=(.+)$/.exec(hash || "");
  if (!m) return null;
  try {
    const { meta, boxes } = await unpackLink(m[2]);
    return m[1] !== "q" ? { kind: "game", data: { ...meta, s: boxes } } : { kind: "station", data: { ...meta, p: boxes[0] } };
  } catch {
    return null;
  }
}
