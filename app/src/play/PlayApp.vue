<script setup>
// The game on a phone. Reads the game (or one station, from a QR code) from
// the address, keeps progress on this phone, opens each station with the
// answer to the one before, and shows what a solved station opens and
// where to go next.
import BrandMark from "../components/BrandMark.vue";
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import LockSim from "../locks/LockSim.vue";
import SheetView from "./SheetView.vue";
import CameraView from "./CameraView.vue";
import WheelView from "./WheelView.vue";
import OverlayView from "./OverlayView.vue";
import ScytaleView from "./ScytaleView.vue";
import PentominoView from "./PentominoView.vue";
import TangramView from "./TangramView.vue";
import TagHuntView from "./TagHuntView.vue";
import SliderView from "./SliderView.vue";
import PhoneCard from "./PhoneCard.vue";
import LiveBar from "./LiveBar.vue";
import CompassLock from "../locks/CompassLock.vue";
import { canNfc, hashOf, listenForTags, tagKey } from "./nfc.js";
import { answerCheck, answerTries, arriveSalt, openerOf, ownerOf, stationLabels, normAnswer, normCode, openBox, readHash, readRelease, releaseSalt, saltFor, PIECE_ITER, pieceSalt, readPiece } from "./gamelink.js";
import { bearing, distance, fixSecrets, parseLatLon } from "../locks/geo.js";
import { keepTry, readTry, tryGameId } from "./trymode.js";
import { api, hasServer } from "../account/api.js";
import { reading, trend } from "./hotcold.js";
import { WORDS } from "./words.js";
import { morseFlasher } from "./morse.js";
import { hintsDue, nextHintIn } from "./hinttime.js";
import SpeakButton from "./SpeakButton.vue";
import AdventureMap from "./AdventureMap.vue";
import Burst from "./Burst.vue";
import { feedback, prefs } from "./feedback.js";
import { Moon, Sun, Volume2, VolumeX, ALargeSmall } from "lucide-vue-next";
import { SITE } from "../publish/github.js";
import { clock, encodeReport, makeReport } from "./report.js";

// went: GPS stations whose place the players have worked out (now walking there).
// times: when each station opened and was solved, tries: wrong answers (for the playtest report).
const fresh = () => ({ meta: null, boxes: {}, open: {}, solved: {}, hints: {}, went: {}, times: {}, tries: {}, needsStart: false, rel: {}, start: "" });
const state = reactive(fresh());
function mark(i, what) {
  const t = (state.times[i] ||= {});
  if (!t[what]) t[what] = Date.now();
  if (what === "o") now.value = Date.now();
}
// The styles of the puzzle pages (published games only), kept apart from the progress.
const css = ref("");
const cssKey = (id) => `outdoorescape.play.css.${id}`;
const problem = ref("");
const offline = ref(false); // playing from the copy on this phone
const busy = ref("");
const w = computed(() => WORDS[state.meta?.l] || WORDS.he);
// The play page lives on the site, beside its privacy page.
const privacyUrl = new URL("privacy.html", location.href).href;
// A Morse station: the screen (and, if asked, a beep and the flashlight) flashes its signals.
const flasher = morseFlasher();
const flashMorse = (i) => flasher.start(state.open[i].mo, w.value.morse, state.meta?.l === "he" ? "rtl" : "ltr");
const storeKey = (id) => `outdoorescape.play.${id}`;

function save() {
  if (!state.meta) return;
  try {
    localStorage.setItem(storeKey(state.meta.id), JSON.stringify(state));
  } catch {
    // Full (large puzzle pages): the game goes on, only progress isn't kept.
  }
}
function load(id) {
  try {
    return JSON.parse(localStorage.getItem(storeKey(id))) || null;
  } catch {
    return null;
  }
}

// A published game: play.html?g=<name>[&s=<station>] loads it from the
// events site. (While developing, &from= points somewhere else.)
async function readPublished() {
  const q = new URLSearchParams(location.search);
  const slug = q.get("g");
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return null;
  const s = parseInt(q.get("s"), 10);
  if (s > 0) scrollTo.value = s - 1;
  const from = (import.meta.env.DEV && q.get("from")) || SITE;
  try {
    const res = await fetch(`${from}${slug}/game.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    const game = await res.json();
    localStorage.setItem(`outdoorescape.play.slug.${slug}`, game.meta.id);
    css.value = typeof game.css === "string" ? game.css : "";
    try {
      if (css.value) localStorage.setItem(cssKey(game.meta.id), css.value);
    } catch {
      // no room: shown now, not offline
    }
    return { kind: "game", data: { ...game.meta, s: game.boxes } };
  } catch {
    // Offline or gone: carry on with what this phone already has.
    const id = localStorage.getItem(`outdoorescape.play.slug.${slug}`);
    const saved = id && load(id);
    if (saved) {
      css.value = localStorage.getItem(cssKey(id)) || "";
      return { kind: "saved", data: saved };
    }
    problem.value = "noGame";
    return { kind: "none" };
  }
}

// A try-out's short link: fetched from the server and kept on this phone.
async function fetchTry() {
  const id = new URLSearchParams(location.search).get("try");
  if (!hasServer() || !/^[a-z0-9]{6,32}$/.test(id || "")) return null;
  try {
    const game = await api(`/tries/${id}`);
    if (!game?.meta || !Array.isArray(game.boxes)) return null;
    keepTry(id, game);
    tester.value = Array.isArray(game.test) ? game.test : [];
    css.value = typeof game.css === "string" ? game.css : "";
    return { kind: "game", data: { ...game.meta, s: game.boxes } };
  } catch {
    return null;
  }
}

// A try-out from the studio: the game it built, with the tester's notes.
const tester = ref(null);
const showAnswers = ref(false);
async function readTryOut() {
  if (!new URLSearchParams(location.search).has("try")) return null;
  const game = readTry(location.search);
  if (!game) {
    // On another device: the game in the address, without the puzzle pages.
    const got = /^#t=/.test(location.hash) && (await readHash(location.hash));
    if (got) {
      const { tn, ...data } = got.data;
      tester.value = Array.isArray(tn) ? tn : [];
      return { kind: "game", data };
    }
    // A short link: the studio left it on the server for a few minutes.
    const fetched = await fetchTry();
    if (fetched) return fetched;
    problem.value = "noTry";
    return { kind: "none" };
  }
  tester.value = game.test || [];
  css.value = typeof game.css === "string" ? game.css : "";
  return { kind: "game", data: { ...game.meta, s: game.boxes } };
}

// A station's QR code from the organisers (#open=<game>.<station>.<code>):
// the game already on this phone, with the code kept until that station is
// reached. The code leaves the address, so it isn't shared on by accident.
function readOpenLink() {
  const piece = readPiece(location.hash);
  const rel = piece || readRelease(location.hash);
  if (!rel) return false;
  history.replaceState(null, "", location.pathname + location.search);
  // The real game's code opens its try-out too, when that's what this phone plays.
  const saved = load(rel.id) || load(tryGameId(rel.id));
  if (!saved) {
    problem.value = "openFirst";
    return true;
  }
  Object.assign(state, fresh(), saved);
  // A tag hunt's piece (#piece=), or a station's opening code (#open=).
  if (piece) state.pcs = { ...(state.pcs || {}), [`${piece.i}.${piece.k}`]: piece.code };
  else state.rel = { ...(state.rel || {}), [rel.i]: rel.code };
  scrollTo.value = rel.i;
  save();
  return true;
}

// What the address brings: a whole game, or one station from its QR code.
async function readAddress() {
  if (readOpenLink()) return;
  let got = (await readTryOut()) || (await readPublished());
  if (got?.kind === "none") return;
  if (got?.kind === "saved") {
    Object.assign(state, got.data);
    offline.value = true;
    return;
  }
  got ||= await readHash(location.hash);
  if (!got) {
    // No game in the address: the game last played on this phone, if any.
    const last = localStorage.getItem("outdoorescape.play.last");
    const saved = last && load(last);
    if (saved) Object.assign(state, saved);
    else problem.value = "noGame";
    return;
  }
  const d = got.data;
  // Another game than the one on screen: start from nothing, not from its progress.
  if (state.meta && state.meta.id !== d.id) Object.assign(state, fresh());
  const saved = load(d.id);
  if (saved) Object.assign(state, saved);
  if (got.kind === "game") {
    const { s, qr, ...meta } = d;
    state.meta = meta;
    s.forEach((box, i) => box && (state.boxes[i] = box));
  } else {
    if (!state.meta) state.meta = { v: 1, id: d.id, t: d.t, l: d.l, th: d.th, n: d.n, in: "" };
    if (d.wu && !state.meta.wu) state.meta.wu = d.wu;
    state.boxes[d.i] = d.p;
    // Scanned here: if the station before it was solved on another phone,
    // this one asks for that answer.
    state.scanned = { ...state.scanned, [d.i]: 1 };
    scrollTo.value = d.i;
  }
  if (!tester.value) localStorage.setItem("outdoorescape.play.last", d.id);
}

// Warm-up stations sit beside the route: each opens together with its main
// station (the one above it in the list), and opens nothing itself.
const isWarm = (i) => !!state.meta?.wu?.includes(i);
const keyOf = (i) => openerOf(state.meta?.n || 0, state.meta?.wu || [], i);
const ownerLabel = (i) => labels.value[ownerOf(state.meta?.n || 0, state.meta?.wu || [], i)];
// What each station is called: 1, 2, 3 on the route; 2א 2ב (2a 2b) for warm-ups.
const labels = computed(() => stationLabels(state.meta?.n || 0, state.meta?.wu || [], state.meta?.l || "en"));

// Open every station whose lock we hold the key to.
async function openWhatWeCan() {
  const n = state.meta?.n || 0;
  for (let i = 0; i < n; i++) {
    if (state.open[i] || !state.boxes[i]) continue;
    const k = keyOf(i);
    const secret = k < 0 ? state.start || "" : state.solved[k]?.secret;
    if (secret == null) continue;
    const content = await openBox(state.boxes[i], secret, saltFor(state.meta.id, i), state.meta.it);
    if (content) {
      state.open[i] = content;
      mark(i, "o");
    } else if (k < 0 && !state.start) state.needsStart = true;
  }
  // Codes from the organisers' QR codes, for stations now reached.
  for (const [k, code] of Object.entries(state.rel || {})) if (state.open[k]?.rl && (await tryRelease(+k, code))) delete state.rel[k];
  // Pieces from a tag hunt's tags, for hunts now open.
  for (const [ik, code] of Object.entries(state.pcs || {})) {
    const [i, k] = ik.split(".").map(Number);
    if (state.open[i]?.th && (state.found?.[i]?.[k] != null || (await tryPiece(i, k, code)))) delete state.pcs[ik];
  }
  save();
}

// Answers: from the lock on screen, or typed.
const typed = reactive({});
const dialled = reactive({});
const wrong = reactive({});
const locks = ref({});
// A tapped picture: its name is the answer. The last one tapped, to mark it.
const tapped = reactive({});
async function tryAnswer(i, how, picked = "") {
  const st = state.open[i];
  if (how === "pick") tapped[i] = picked;
  const input = how === "lock" ? normCode(dialled[i], st.lk.t) : how === "none" ? "" : how === "pick" ? normAnswer(picked) : normAnswer(typed[i]);
  if (how !== "none" && !input) return;
  busy.value = `s${i}`;
  // A typed answer: the whole of it, then the runs of its words.
  const tries = how === "text" ? answerTries(typed[i]) : [input];
  let after = null;
  let secret = input;
  for (const t of tries) {
    after = await openBox(st.a, t, saltFor(state.meta.id, i + 1), state.meta.it);
    if (after) {
      secret = t;
      break;
    }
  }
  busy.value = "";
  if (!after) {
    wrong[i] = (wrong[i] || 0) + 1;
    state.tries[i] = (state.tries[i] || 0) + 1;
    save();
    locks.value[i]?.shake?.();
    feedback.wrong();
    return;
  }
  await solved(i, secret, after);
}

// A GPS station's answer: right or wrong, it opens nothing; the place does.
const placeTyped = reactive({});
async function checkPlace(i) {
  const st = state.open[i];
  if (!normAnswer(placeTyped[i])) return;
  const want = [].concat(st.ah);
  let right = false;
  for (const t of answerTries(placeTyped[i])) if (want.includes(await answerCheck(t, saltFor(state.meta.id, i)))) right = true;
  if (right) {
    wrong[`g${i}`] = 0;
    state.went = { ...state.went, [i]: true };
  } else {
    wrong[`g${i}`] = (wrong[`g${i}`] || 0) + 1;
    state.tries[i] = (state.tries[i] || 0) + 1;
    save();
    feedback.wrong();
  }
}

// Confetti when a station opens; more of it at the treasure.
const burstAt = ref(0);
const bigBurst = ref(false);
async function solved(i, secret, after) {
  wrong[i] = 0;
  const warm = !!after.w;
  bigBurst.value = !after.nx && !warm;
  burstAt.value = Date.now();
  state.solved[i] = { secret, after };
  mark(i, "s");
  if (after.nx || warm) feedback.right();
  else feedback.treasure();
  await openWhatWeCan();
  if (!warm) setTimeout(() => document.getElementById(`st-${i + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 700);
}

// A GPS station: watch the position for a while and try the squares of the
// map each reading reaches. Stops when it opens, when a precise reading
// still doesn't, or after 25 seconds.
const gps = reactive({}); // i -> { state: looking | far | denied | none | error, acc }
async function imHere(i, attempt = tryFix) {
  if (!navigator.geolocation) return (gps[i] = { state: "none" });
  gps[i] = { state: "looking" };
  let trying = false;
  let done = false;
  let best = Infinity;
  const stop = (next) => {
    done = true;
    navigator.geolocation.clearWatch(watchId);
    clearTimeout(timer);
    if (next) gps[i] = next;
  };
  const timer = setTimeout(() => !done && stop({ state: best < Infinity ? "far" : "error", acc: Math.round(best) }), 25000);
  const watchId = navigator.geolocation.watchPosition(
    async (pos) => {
      if (done || trying) return;
      trying = true;
      const { latitude: lat, longitude: lon, accuracy } = pos.coords;
      best = Math.min(best, accuracy);
      gps[i] = { state: "looking", acc: Math.round(accuracy) };
      const opened = await attempt(i, { lat, lon, accuracy }, () => done);
      trying = false;
      if (opened) return stop({ state: "here" });
      if (accuracy <= 12) stop({ state: "far", acc: Math.round(accuracy) });
    },
    (err) => stop({ state: err.code === 1 ? "denied" : "error" }),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 },
  );
}

/** Try the map squares a position reaches; true when the station opened. */
async function tryFix(i, fix, cancelled = () => false) {
  const st = state.open[i];
  for (const key of fixSecrets(fix, st.gp)) {
    if (cancelled()) break;
    const after = await openBox(st.a, key, saltFor(state.meta.id, i + 1), state.meta.it);
    if (after) {
      await solved(i, key, after);
      return true;
    }
  }
  return false;
}

// A station that opens when the players get there: its box holds where to
// go, and the challenge in an inner box that only the place opens.
async function tryArrive(i, fix, cancelled = () => false) {
  const st = state.open[i];
  for (const key of fixSecrets(fix, st.ar.g)) {
    if (cancelled()) break;
    const inner = await openBox(st.in, key, arriveSalt(state.meta.id, i), state.meta.it);
    if (inner) {
      stopWay(i);
      state.open[i] = inner;
      // Its hints wait from now, not from when the way was shown.
      state.times[i] = { ...state.times[i], o: Date.now() };
      now.value = Date.now();
      save();
      feedback.right();
      return true;
    }
  }
  return false;
}
// A station the organisers open: its code (typed, or from the QR's link)
// opens the inner box.
const releaseTyped = reactive({});
const releaseWrong = reactive({});
async function tryRelease(i, code = releaseTyped[i]) {
  const digits = String(code || "").replace(/\D/g, "");
  return digits ? openReleased(i, digits) : false;
}
// secret: the code's digits, or a tag's key (nfc.js tagKey).
async function openReleased(i, secret, quiet = false) {
  const st = state.open[i];
  if (!st?.rl || !secret) return false;
  busy.value = `r${i}`;
  const inner = await openBox(st.in, secret, releaseSalt(state.meta.id, i), state.meta.it);
  busy.value = "";
  if (!inner) {
    if (quiet) return false;
    releaseWrong[i] = true;
    feedback.wrong();
    return false;
  }
  releaseWrong[i] = false;
  state.open[i] = inner;
  state.times[i] = { ...state.times[i], o: Date.now() };
  now.value = Date.now();
  save();
  feedback.right();
  return true;
}

// A tag hunt: a piece opens with its tag's code, or with the serial number
// of a tag already in place. Quietly: a touch tries every piece.
const huntSaid = reactive({});
async function tryPiece(i, k, secret) {
  const box = state.open[i]?.th?.p?.[k];
  if (!box || !secret) return false;
  const got = await openBox(box, secret, pieceSalt(state.meta.id, i, k), PIECE_ITER);
  if (!got) return false;
  foundPiece(i, k, got.v);
  return true;
}
function foundPiece(i, k, v) {
  state.found = { ...(state.found || {}), [i]: { ...(state.found?.[i] || {}), [k]: v } };
  huntSaid[i] = w.value.hunt.got(state.open[i].th.m[k], v);
  save();
  feedback.right();
  const th = state.open[i].th;
  if (nfcAt.value === i && th.m.every((_, j) => state.found[i][j] != null)) {
    nfcStop?.abort();
    nfcAt.value = -1;
  }
}
// The try-out's buttons, and the studio preview's: as if the tag was touched.
async function pretendPiece(i, k) {
  const th = state.open[i]?.th;
  if (th?.dm) return foundPiece(i, k, th.dm[k]);
  const code = tester.value?.[i]?.pieces?.[k];
  if (code) await tryPiece(i, k, code);
}

// A station hidden in an NFC tag: on Chrome for Android the page reads the
// tag itself (other phones open the tag's link, which comes back here).
const nfcOn = canNfc();
const nfcAt = ref(-1);
const nfcSay = reactive({});
let nfcStop = null;
async function scanTag(i) {
  nfcStop?.abort();
  const ctl = new AbortController();
  nfcStop = ctl;
  nfcAt.value = i;
  nfcSay[i] = "";
  huntSaid[i] = "";
  try {
    await listenForTags(async (links, serial) => {
      const mine = (id) => id === state.meta.id || tryGameId(id) === state.meta.id;
      // A tag hunt's piece: this hunt's, or another one's (kept for when it opens).
      const piece = links.map((l) => readPiece(hashOf(l))).find((p) => p && mine(p.id));
      if (piece) {
        if (state.found?.[piece.i]?.[piece.k] != null) huntSaid[i] = w.value.hunt.already;
        else if (state.open[piece.i]?.th && (await tryPiece(piece.i, piece.k, piece.code))) {
          if (piece.i !== i) nfcSay[i] = "nfcOther";
        } else {
          state.pcs = { ...(state.pcs || {}), [`${piece.i}.${piece.k}`]: piece.code };
          save();
          nfcSay[i] = "nfcOther";
        }
        return;
      }
      // A tag already in place: a piece of this hunt not found yet?
      const th = state.open[i]?.th;
      const placed = tagKey(serial);
      if (th && placed) {
        for (let k = 0; k < th.m.length; k++) {
          if (state.found?.[i]?.[k] == null && (await tryPiece(i, k, placed))) return;
        }
      }
      const rel = links.map((l) => readRelease(hashOf(l))).find(Boolean);
      const ours = rel && mine(rel.id);
      // A tag already in place (not written for the game): its serial
      // number opens this station, or another one already reached.
      const key = !ours && tagKey(serial);
      if (key) {
        const reached = [i, ...Object.keys(state.open).map(Number).filter((k) => k !== i && state.open[k]?.nt)];
        for (const k of reached) {
          if (state.open[k]?.nt && (await openReleased(k, key, true))) {
            if (k === i) {
              ctl.abort();
              nfcAt.value = -1;
            } else nfcSay[i] = "nfcOther";
            return;
          }
        }
      }
      // A try-out takes the real game's tags too, so they can be tried.
      if (!ours) {
        nfcSay[i] = "nfcNotGame";
        feedback.wrong();
      } else if (rel.i !== i) {
        nfcSay[i] = "nfcOther";
        await liveRelease(rel.i, rel.code);
      } else if (await tryRelease(i, rel.code)) {
        ctl.abort();
        nfcAt.value = -1;
      }
    }, ctl.signal, () => {
      nfcSay[i] = "nfcUnreadable";
      feedback.wrong();
    });
  } catch {
    if (ctl.signal.aborted) return;
    nfcAt.value = -1;
    nfcSay[i] = "nfcOff";
  }
}

// The organisers opened a station in a live game: now, or once it's reached.
// Joined a run: the game's clock starts now, as the organisers' does.
function liveJoined(at) {
  state.from = at;
  save();
}
async function liveRelease(i, code) {
  state.rel = { ...(state.rel || {}), [i]: code };
  await openWhatWeCan();
}

// Showing the way there: distance and direction, as the players walk.
const way = reactive({}); // i -> { m, dir } | { wait: true }
const wayWatch = {};
function showWay(i) {
  if (!navigator.geolocation) return (gps[i] = { state: "none" });
  way[i] = { wait: true };
  const p = state.open[i].ar.p;
  const to = { lat: p.la, lon: p.lo };
  wayWatch[i] = navigator.geolocation.watchPosition(
    (pos) => {
      const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      const m = distance(here, to);
      way[i] = { m, dir: w.value.arriveDirs[Math.round(bearing(here, to) / 45) % 8], near: m <= p.r };
    },
    (err) => {
      if (err.code !== 1) return;
      stopWay(i);
      gps[i] = { state: "denied" };
    },
    { enableHighAccuracy: true, maximumAge: 0 },
  );
}
function stopWay(i) {
  if (wayWatch[i] != null) navigator.geolocation.clearWatch(wayWatch[i]);
  delete wayWatch[i];
  delete way[i];
}
const mapsUrl = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.la},${p.lo}`;
// In a try-out: arrive without walking there.
async function pretendArrive(i) {
  const place = parseLatLon(tester.value?.[i]?.arrive);
  if (!place) return (gps[i] = { state: "noplace" });
  gps[i] = { state: "looking", acc: 5 };
  gps[i] = (await tryArrive(i, { ...place, accuracy: 5 })) ? { state: "here" } : { state: "far", acc: 5 };
}

// Hot and cold: follow the position and say warmer or colder; at the place
// itself, try to open the station as "We're here" does.
const hc = reactive({}); // i -> { heat, trend, anchor }
const hcWatch = {};
function startHotCold(i) {
  if (!navigator.geolocation) return (gps[i] = { state: "none" });
  hc[i] = { heat: "", trend: "", anchor: null };
  let opening = false;
  hcWatch[i] = navigator.geolocation.watchPosition(
    async (pos) => {
      const { latitude: lat, longitude: lon, accuracy } = pos.coords;
      const now = reading({ lat, lon }, state.open[i].hc);
      const cur = hc[i];
      if (!cur) return;
      const t = trend(cur.anchor, now.metres);
      hc[i] = { heat: now.heat, trend: t || cur.trend, anchor: t || cur.anchor == null ? now.metres : cur.anchor };
      if (now.heat === "here" && !opening) {
        opening = true;
        if (await tryFix(i, { lat, lon, accuracy })) return stopHotCold(i);
        opening = false;
      }
    },
    (err) => {
      // A moment without a fix is normal on the move: keep listening. Only a
      // refusal ends it.
      if (err.code !== 1) return;
      stopHotCold(i);
      gps[i] = { state: "denied" };
    },
    { enableHighAccuracy: true, maximumAge: 0 },
  );
}
function stopHotCold(i) {
  if (hcWatch[i] != null) navigator.geolocation.clearWatch(hcWatch[i]);
  delete hcWatch[i];
  delete hc[i];
}

// In a try-out: stand at the station's place without walking there.
async function pretendHere(i) {
  const place = parseLatLon(tester.value?.[i]?.place);
  if (!place) return (gps[i] = { state: "noplace" });
  gps[i] = { state: "looking", acc: 5 };
  gps[i] = (await tryFix(i, { ...place, accuracy: 5 })) ? { state: "here" } : { state: "far", acc: 5 };
}

// The start code, when the game has one.
const start = ref("");
async function tryStart() {
  const content = await openBox(state.boxes[0], normAnswer(start.value), saltFor(state.meta.id, 0), state.meta.it);
  if (!content) {
    wrong.start = (wrong.start || 0) + 1;
    return;
  }
  state.open[0] = content;
  state.start = normAnswer(start.value);
  state.needsStart = false;
  await openWhatWeCan();
}

// A station from a QR code, on a phone that didn't solve the one before.
const prevTyped = reactive({});
async function tryPrevious(i) {
  const input = normAnswer(prevTyped[i]) || normCode(prevTyped[i], "directions");
  const content = await openBox(state.boxes[i], input, saltFor(state.meta.id, i), state.meta.it);
  if (!content) {
    wrong[`p${i}`] = (wrong[`p${i}`] || 0) + 1;
    return;
  }
  state.open[i] = content;
  mark(i, "o");
  state.solved[keyOf(i)] ||= { secret: input, after: null };
  await openWhatWeCan();
}

// What the 🔊 buttons read: a station as it opens, and where to go once solved.
function openText(i) {
  const o = state.open[i];
  return [o.ti, o.wh, o.tx].filter(Boolean).join(". ");
}
function afterText(i) {
  const a = state.solved[i].after;
  const parts = [a.o];
  if (a.k?.length) parts.push(w.value.keysFor(a.k));
  if (a.nx) parts.push(`${w.value.goTo} ${a.nx.ti}${a.nx.wh ? `, ${a.nx.wh}` : ""}`);
  return parts.filter(Boolean).join(". ");
}
function showHint(i) {
  state.hints[i] = (state.hints[i] || 0) + 1;
  save();
}
// Hints by time: the clock ticks while the game has a rule for them.
const now = ref(Date.now());
const tick = setInterval(() => {
  if (state.meta?.ha) now.value = Date.now();
}, 15000);
onBeforeUnmount(() => {
  clearInterval(tick);
  Object.keys(wayWatch).forEach(stopWay);
});
const openedAt = (i) => state.times[i]?.o;
/** May the players open another hint at station i now? */
function hintReady(i) {
  const shown = state.hints[i] || 0;
  return shown < hintsDue(state.meta?.ha, openedAt(i), now.value, state.open[i].h.length);
}
const hintWait = (i) => nextHintIn(state.meta?.ha, openedAt(i), now.value, state.hints[i] || 0, state.open[i].h.length);
// With "auto", due hints open by themselves at the stations still being solved.
watch(now, () => {
  const rule = state.meta?.ha;
  if (!rule?.a) return;
  let changed = false;
  for (const i of Object.keys(state.open)) {
    if (state.solved[i]?.after || !state.open[i]?.h?.length) continue;
    const due = hintsDue(rule, openedAt(i), now.value, state.open[i].h.length);
    if ((state.hints[i] || 0) < due) {
      state.hints[i] = due;
      changed = true;
    }
  }
  if (changed) save();
});
function restart() {
  if (!confirm(w.value.restartAsk)) return;
  Object.assign(state, { open: {}, solved: {}, hints: {}, times: {}, tries: {}, needsStart: false, start: "" });
  // What was typed in the stations' boxes goes too.
  for (const key of Object.keys(localStorage)) if (key.startsWith(`outdoorescape.card.${state.meta.id}.`)) localStorage.removeItem(key);
  save();
  openWhatWeCan();
}

const stations = computed(() => Array.from({ length: state.meta?.n || 0 }, (_, i) => i));
// The trail on the map: what each stop shows.
const mapSolved = computed(() => stations.value.map((i) => !!state.solved[i]?.after));
const mapOpen = computed(() => stations.value.map((i) => !!state.open[i]));
const mapIcons = computed(() => stations.value.map((i) => state.open[i]?.ic || ""));
const mapTitles = computed(() => stations.value.map((i) => state.open[i]?.ti || ""));
// A solved station's puzzle, shown again when the players want to look back
// at it (from its card, or by tapping its stop on the map).
const review = reactive({});
const hasPuzzle = (i) => {
  const c = state.open[i];
  return !!c && !c.rl && !c.in && !!(c.tx || c.mo || c.cm || c.cw || c.ov || c.sc || c.pt || c.tg || c.th || c.sl || c.pc || c.sh?.length);
};
const goTo = async (i) => {
  if (state.solved[i]?.after && hasPuzzle(i)) review[i] = true;
  await nextTick();
  document.getElementById(`st-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
};
const doneCount = computed(() => Object.keys(state.solved).filter((k) => state.solved[k]?.after).length);
const finale = computed(() => {
  let last = (state.meta?.n || 0) - 1;
  while (last > 0 && isWarm(last)) last--;
  return state.solved[last]?.after ? state.solved[last].after.f || w.value.wellDone : null;
});
// The playtest report at the end: each station's time, hints and wrong
// answers, and a link that brings them to the organisers' studio.
const report = computed(() => (finale.value ? makeReport(state) : null));
const reportLink = computed(() => (report.value ? `${new URL("studio.html", location.href).href.split("?")[0]}#/playtest/${encodeReport(report.value)}` : ""));
const sent = ref("");
async function sendReport() {
  const url = reportLink.value;
  try {
    if (navigator.share) {
      await navigator.share({ title: w.value.reportTitle, text: `${state.meta.t}: ${w.value.reportTitle}`, url });
      return;
    }
  } catch (e) {
    if (e?.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(url);
    sent.value = "copied";
  } catch {
    sent.value = "show";
  }
}

// Where the next station is, as the solved one before it told us.
const whereNext = (i) => (isWarm(i) ? "" : state.solved[keyOf(i)]?.after?.nx?.wh || "");
const scrollTo = ref(null);

watch(
  () => state.meta,
  (m) => {
    if (!m) return;
    document.documentElement.lang = m.l;
    document.documentElement.dir = m.l === "he" ? "rtl" : "ltr";
    document.title = m.t;
  },
);
// The game's colours, or night colours when the players ask for them.
watch(
  () => [state.meta?.th, prefs.night],
  ([th, night]) => {
    if (state.meta) document.documentElement.dataset.theme = night ? "night" : th || "desert";
  },
  { immediate: true },
);

// The game's photos (on the server, a month): fetched now, while there's
// signal, so the offline copy (play-sw.js) has them when a station opens.
function keepPhotos() {
  const urls = state.meta?.ph;
  if (!Array.isArray(urls) || !urls.length || !("caches" in window)) return;
  for (const u of urls) if (/^https:\/\/[^/]+\/photos\/[0-9a-f]{40}$/.test(u)) fetch(u, { mode: "cors" }).catch(() => {});
}

onMounted(async () => {
  await readAddress();
  await openWhatWeCan();
  keepPhotos();
  if (scrollTo.value != null) setTimeout(() => document.getElementById(`st-${scrollTo.value}`)?.scrollIntoView({ block: "start" }), 300);
});
onBeforeUnmount(() => nfcStop?.abort());
window.addEventListener("hashchange", async () => {
  await readAddress();
  await openWhatWeCan();
});
</script>

<template>
  <main class="play" :class="{ big: prefs.big }">
    <p v-if="problem === 'noGame'" class="empty">{{ WORDS.he.noGame }}<br /><span dir="ltr">{{ WORDS.en.noGame }}</span><br /><span dir="ltr" lang="es">{{ WORDS.es.noGame }}</span></p>
    <p v-else-if="problem === 'openFirst'" class="empty">{{ WORDS.he.openFirst }}<br /><span dir="ltr">{{ WORDS.en.openFirst }}</span><br /><span dir="ltr" lang="es">{{ WORDS.es.openFirst }}</span></p>
    <p v-else-if="problem === 'noTry'" class="empty">{{ WORDS.he.noTry }}<br /><span dir="ltr">{{ WORDS.en.noTry }}</span><br /><span dir="ltr" lang="es">{{ WORDS.es.noTry }}</span></p>

    <template v-else-if="state.meta">
      <header class="top">
        <div class="top-row">
          <BrandMark :size="30" />
          <h1>{{ state.meta.t }}</h1>
          <div class="prefs">
            <button class="pref" :aria-pressed="prefs.sound" :aria-label="w.prefSound" :title="w.prefSound" @click="prefs.sound = !prefs.sound">
              <component :is="prefs.sound ? Volume2 : VolumeX" :size="18" />
            </button>
            <button class="pref" :aria-pressed="prefs.night" :aria-label="w.prefNight" :title="w.prefNight" @click="prefs.night = !prefs.night">
              <component :is="prefs.night ? Sun : Moon" :size="18" />
            </button>
            <button class="pref" :aria-pressed="prefs.big" :aria-label="w.prefBig" :title="w.prefBig" @click="prefs.big = !prefs.big">
              <ALargeSmall :size="18" />
            </button>
          </div>
        </div>
        <div class="progress" role="progressbar" aria-valuemin="0" :aria-valuemax="state.meta.n" :aria-valuenow="doneCount" :aria-label="w.progress(doneCount, state.meta.n)">
          <span v-for="i in stations" :key="i" :class="{ done: state.solved[i]?.after, open: state.open[i] && !state.solved[i]?.after }" />
        </div>
      </header>

      <div v-if="tester" class="tryout">
        <p>{{ w.tryBanner }}</p>
        <button class="ghost small" @click="showAnswers = !showAnswers">{{ showAnswers ? w.tryHide : w.tryShow }}</button>
      </div>
      <p v-if="offline" class="offline">📵 {{ w.offline }}</p>
      <!-- A try-out joins only a rehearsal (a run of the try-out's own id). -->
      <LiveBar :state="state" :words="w.live" :finale="!!finale" @release="liveRelease" @joined="liveJoined" />
      <AdventureMap
        v-if="state.meta.n"
        :n="state.meta.n"
        :solved="mapSolved"
        :open="mapOpen"
        :icons="mapIcons"
        :titles="mapTitles"
        :theme="state.meta.th || ''"
        :seed="String(state.meta.id || '')"
        :warm="state.meta.wu || []"
        :labels="labels"
        :rtl="state.meta.l === 'he'"
        :found="!!finale"
        :label="w.progress(doneCount, state.meta.n)"
        @go="goTo"
      />
      <Burst :at="burstAt" :big="bigBurst" />
      <p v-if="state.meta.in" class="intro"><SpeakButton id="intro" :text="state.meta.in" :lang="state.meta.l" :label="w.readAloud" />{{ state.meta.in }}</p>

      <section v-if="state.needsStart && !state.open[0]" class="card start">
        <h2>🔑 {{ w.startTitle }}</h2>
        <p>{{ w.startText }}</p>
        <form class="answer" @submit.prevent="tryStart">
          <input v-model="start" dir="auto" autocomplete="off" :placeholder="w.startPlaceholder" />
          <button class="go">{{ w.check }}</button>
        </form>
        <p v-if="wrong.start" class="nope">{{ w.wrong }}</p>
      </section>

      <section
        v-for="i in stations"
        :id="`st-${i}`"
        :key="i"
        class="card"
        :class="{ solved: state.solved[i]?.after, locked: !state.open[i] }"
      >
        <!-- Solved: what it opened, and where next. -->
        <template v-if="state.solved[i]?.after">
          <h2><SpeakButton :id="`after-${i}`" :text="afterText(i)" :lang="state.meta.l" :label="w.readAloud" /><span class="num">✓</span> {{ state.open[i]?.ti || w.station(labels[i]) }}</h2>
          <p v-if="state.solved[i].after.w" class="next">🔸 {{ w.wellDone }} {{ w.warmDone }}</p>
          <p v-if="state.solved[i].after.o" class="opens">🔓 {{ state.solved[i].after.o }}</p>
          <p v-if="state.solved[i].after.k?.length" class="opens">🔑 {{ w.keysFor(state.solved[i].after.k) }}</p>
          <p v-if="state.solved[i].after.nx" class="next">
            {{ w.arrow }} {{ w.goTo }} <b>{{ state.solved[i].after.nx.ti }}</b><template v-if="state.solved[i].after.nx.wh"> · {{ state.solved[i].after.nx.wh }}</template>
          </p>
          <button v-if="hasPuzzle(i)" class="ghost small" :aria-expanded="!!review[i]" @click="review[i] = !review[i]">
            {{ review[i] ? w.reviewHide : w.reviewShow }}
          </button>
          <div v-if="review[i] && hasPuzzle(i)" class="review">
            <p v-if="state.open[i].tx" class="text">{{ state.open[i].tx }}</p>
            <div v-if="state.open[i].mo" class="morse">
              <button class="ghost" @click="flashMorse(i)">{{ w.morse.button }}</button>
            </div>
            <CameraView v-if="state.open[i].cm" :key="`rcam-${i}`" :cam="state.open[i].cm" :words="w.camera" />
            <WheelView v-if="state.open[i].cw" :key="`rwheel-${i}`" :wheel="state.open[i].cw" :words="w.wheel" />
            <OverlayView v-if="state.open[i].ov" :key="`rov-${i}`" :overlay="state.open[i].ov" :words="w.overlay" />
            <ScytaleView v-if="state.open[i].sc" :key="`rsc-${i}`" :scytale="state.open[i].sc" :words="w.scytale" />
            <PentominoView v-if="state.open[i].pt" :key="`rpt-${i}`" :puzzle="state.open[i].pt" :words="w.pentomino" :store="`outdoorescape.pento.${state.meta.id}.${i}`" />
            <TangramView v-if="state.open[i].tg" :key="`rtg-${i}`" :puzzle="state.open[i].tg" :words="w.tangram" :store="`outdoorescape.tangram.${state.meta.id}.${i}`" />
            <TagHuntView
              v-if="state.open[i].th" :key="`rtgh-${i}`" :hunt="state.open[i].th" :found="state.found?.[i] || {}" :words="w.hunt"
              :can-scan="nfcOn" :listening="nfcAt === i" :said="nfcSay[i] ? w[nfcSay[i]] : huntSaid[i] || ''"
              :tester="tester && showAnswers ? tester[i]?.pieces || null : null" @scan="scanTag(i)" @pretend="pretendPiece(i, $event)"
            />
            <SliderView v-if="state.open[i].sl" :key="`rsl-${i}`" :slider="state.open[i].sl" :words="w.slider" />
            <PhoneCard v-if="state.open[i].pc" :key="`rpc-${i}`" :card="state.open[i].pc" :store="`outdoorescape.card.${state.meta.id}.${i}`" :css="css" />
            <SheetView v-if="state.open[i].sh?.length" :sheets="state.open[i].sh" :css="css" :dir="state.meta.l === 'he' ? 'rtl' : 'ltr'" :words="w.sheets" />
            <p v-for="(h, j) in state.open[i].h.slice(0, state.hints[i] || 0)" :key="`rh${j}`" class="hint">💡 {{ h }}</p>
          </div>
        </template>

        <!-- Opens on arrival: where to go, the way there, and "We're here". -->
        <template v-else-if="state.open[i]?.rl">
          <h2><span class="num">{{ labels[i] }}</span> {{ state.open[i].ic }} {{ state.open[i].ti }}<small v-if="isWarm(i)" class="warm-tag">🔸 {{ w.warmUp }}</small></h2>
          <p v-if="state.open[i].wh" class="where">📍 {{ state.open[i].wh }}</p>
          <p class="ask">🔒 {{ state.open[i].nf ? w.nfcText : w.releaseText }}</p>
          <p v-if="tester && showAnswers && tester[i]?.release" class="notes">
            <span>🔓 {{ w.releaseTry }}: <b dir="ltr">{{ tester[i].release }}</b></span>
          </p>
          <template v-if="state.open[i].nf">
            <button v-if="nfcOn" class="go tag-scan" :class="{ on: nfcAt === i }" :disabled="nfcAt === i" @click="scanTag(i)">
              {{ nfcAt === i ? w.nfcListening : w.nfcScan }}
            </button>
            <p v-else class="tag-how">📶 {{ state.open[i].nt ? w.nfcPlaced : w.nfcHow }}</p>
            <p v-if="nfcSay[i]" class="nope">{{ w[nfcSay[i]] }}</p>
          </template>
          <component :is="state.open[i].nf ? 'details' : 'div'" class="tag-code" :open="state.open[i].nt && !nfcOn ? true : undefined">
            <summary v-if="state.open[i].nf">{{ w.nfcCode }}</summary>
            <form class="answer" @submit.prevent="tryRelease(i)">
              <input
                v-model="releaseTyped[i]" inputmode="numeric" autocomplete="off" dir="ltr"
                :placeholder="w.releaseCode" :aria-label="w.releaseCode" @input="releaseWrong[i] = false"
              />
              <button class="go" :disabled="busy === `r${i}`">{{ w.releaseOpen }}</button>
            </form>
            <p v-if="releaseWrong[i]" class="nope">{{ w.releaseWrong }}</p>
          </component>
        </template>

        <template v-else-if="state.open[i]?.in">
          <h2><span class="num">{{ labels[i] }}</span> {{ state.open[i].ic }} {{ state.open[i].ti }}<small v-if="isWarm(i)" class="warm-tag">🔸 {{ w.warmUp }}</small></h2>
          <p v-if="state.open[i].wh" class="where">📍 {{ state.open[i].wh }}</p>
          <p class="ask">🔒 {{ w.arriveText }}</p>
          <div v-if="state.open[i].ar.p" class="way">
            <p v-if="way[i]?.near" class="here-now">{{ w.arriveNear }}</p>
            <p v-else-if="way[i] && !way[i].wait" class="far">{{ w.arriveAway(w.metres(way[i].m), way[i].dir) }}</p>
            <p v-else-if="way[i]" class="small">{{ w.gpsLooking() }}</p>
            <div class="way-row">
              <button v-if="!way[i]" class="ghost" @click="showWay(i)">{{ w.arriveWay }}</button>
              <button v-else class="ghost small" @click="stopWay(i)">{{ w.arriveStop }}</button>
              <a class="ghost button" :href="mapsUrl(state.open[i].ar.p)" target="_blank" rel="noopener">{{ w.arriveMaps }}</a>
            </div>
          </div>
          <button class="go wide" :disabled="gps[i]?.state === 'looking'" @click="imHere(i, tryArrive)">
            {{ gps[i]?.state === "looking" ? w.gpsLooking(gps[i].acc) : w.gpsHere }}
          </button>
          <button v-if="tester" class="ghost wide" @click="pretendArrive(i)">{{ w.tryPretend }}</button>
          <p v-if="gps[i]?.state === 'noplace'" class="nope">{{ w.tryNoPlace }}</p>
          <p v-else-if="gps[i] && gps[i].state !== 'looking' && gps[i].state !== 'here'" class="nope">{{ w.gps[gps[i].state](gps[i].acc) }}</p>
        </template>

        <!-- Open: the challenge, hints and the answer. -->
        <template v-else-if="state.open[i]">
          <h2><SpeakButton :id="`open-${i}`" :text="openText(i)" :lang="state.meta.l" :label="w.readAloud" /><span class="num">{{ labels[i] }}</span> {{ state.open[i].ic }} {{ state.open[i].ti }}<small v-if="isWarm(i)" class="warm-tag">🔸 {{ w.warmUp }}</small></h2>
          <p v-if="state.open[i].wh" class="where">📍 {{ state.open[i].wh }}</p>
          <p v-if="state.open[i].tx" class="text">{{ state.open[i].tx }}</p>
          <p v-if="state.open[i].ky" class="where">🔑 {{ w.keyFrom(state.open[i].ky.n, state.open[i].ky.ti) }}</p>
          <p v-if="tester && showAnswers && tester[i]" class="notes">
            <span v-if="tester[i].answer">🔑 {{ w.tryAnswer }}: <b dir="auto">{{ tester[i].answer.split("|").join(" / ") }}</b></span>
            <span v-if="tester[i].code">⚿ {{ w.tryCode }}: <b dir="auto">{{ tester[i].code }}</b></span>
            <span v-if="tester[i].place">📍 {{ w.tryPlace }}: <b dir="ltr">{{ tester[i].place }}</b></span>
          </p>
          <div v-if="state.open[i].mo" class="morse">
            <button class="ghost" @click="flashMorse(i)">{{ w.morse.button }}</button>
            <p class="small">{{ w.morse.hint }}</p>
          </div>
          <CameraView v-if="state.open[i].cm" :key="`cam-${i}`" :cam="state.open[i].cm" :words="w.camera" />
          <WheelView v-if="state.open[i].cw" :key="`wheel-${i}`" :wheel="state.open[i].cw" :words="w.wheel" />
          <OverlayView v-if="state.open[i].ov" :key="`ov-${i}`" :overlay="state.open[i].ov" :words="w.overlay" />
          <ScytaleView v-if="state.open[i].sc" :key="`sc-${i}`" :scytale="state.open[i].sc" :words="w.scytale" />
          <PentominoView v-if="state.open[i].pt" :key="`pt-${i}`" :puzzle="state.open[i].pt" :words="w.pentomino" :store="`outdoorescape.pento.${state.meta.id}.${i}`" />
          <TangramView v-if="state.open[i].tg" :key="`tg-${i}`" :puzzle="state.open[i].tg" :words="w.tangram" :store="`outdoorescape.tangram.${state.meta.id}.${i}`" />
            <TagHuntView
              v-if="state.open[i].th" :key="`tgh-${i}`" :hunt="state.open[i].th" :found="state.found?.[i] || {}" :words="w.hunt"
              :can-scan="nfcOn" :listening="nfcAt === i" :said="nfcSay[i] ? w[nfcSay[i]] : huntSaid[i] || ''"
              :tester="tester && showAnswers ? tester[i]?.pieces || null : null" @scan="scanTag(i)" @pretend="pretendPiece(i, $event)"
            />
          <SliderView v-if="state.open[i].sl" :key="`sl-${i}`" :slider="state.open[i].sl" :words="w.slider" />
          <PhoneCard v-if="state.open[i].pc" :key="`pc-${i}`" :card="state.open[i].pc" :store="`outdoorescape.card.${state.meta.id}.${i}`" :css="css" />
          <SheetView v-if="state.open[i].sh?.length" :sheets="state.open[i].sh" :css="css" :dir="state.meta.l === 'he' ? 'rtl' : 'ltr'" :words="w.sheets" />

          <div v-if="state.open[i].h.length" class="hints">
            <p v-for="(h, j) in state.open[i].h.slice(0, state.hints[i] || 0)" :key="j" class="hint"><SpeakButton :id="`hint-${i}-${j}`" :text="h" :lang="state.meta.l" :label="w.readAloud" />💡 {{ h }}</p>
            <button v-if="hintReady(i)" class="ghost" @click="showHint(i)">
              💡 {{ w.hint(state.hints[i] || 0) }}
            </button>
            <p v-else-if="hintWait(i) != null && !state.solved[i]?.after" class="small hint-wait">
              ⏳ {{ state.meta.ha.a ? w.hintOpensIn(hintWait(i)) : w.hintIn(hintWait(i)) }}
            </p>
          </div>

          <template v-if="state.open[i].gp">
            <template v-if="state.open[i].ah && !state.went?.[i]">
              <p class="ask">{{ w.gpsDecode }}</p>
              <form class="answer" @submit.prevent="checkPlace(i)">
                <input v-model="placeTyped[i]" dir="auto" autocomplete="off" :placeholder="w.answerPlaceholder" />
                <button class="go">{{ w.check }}</button>
              </form>
              <p v-if="wrong[`g${i}`]" class="nope">{{ w.wrong }}</p>
            </template>
            <p v-if="state.open[i].ah && state.went?.[i]" class="ask right">✓ {{ w.gpsRight }}</p>
            <p v-else-if="!state.open[i].ah" class="ask">📍 {{ w.gpsGo }}</p>
            <button v-if="!state.open[i].ah || state.went?.[i]" class="go wide" :disabled="gps[i]?.state === 'looking'" @click="imHere(i)">
              {{ gps[i]?.state === "looking" ? w.gpsLooking(gps[i].acc) : w.gpsHere }}
            </button>
            <div v-if="state.open[i].hc && (!state.open[i].ah || state.went?.[i])" class="hotcold" :class="hc[i]?.heat">
              <button v-if="!hc[i]" class="ghost wide" @click="startHotCold(i)">{{ w.hcStart }}</button>
              <template v-else>
                <p class="heat">{{ hc[i].heat ? w.hcHeat[hc[i].heat] : w.hcWait }}</p>
                <p v-if="hc[i].trend" class="trend">{{ w.hcTrend[hc[i].trend] }}</p>
                <p v-else class="muted">{{ w.hcHint }}</p>
                <button class="ghost small" @click="stopHotCold(i)">{{ w.hcStop }}</button>
              </template>
            </div>
            <button v-if="tester && (!state.open[i].ah || state.went?.[i])" class="ghost wide" @click="pretendHere(i)">{{ w.tryPretend }}</button>
            <p v-if="gps[i]?.state === 'noplace'" class="nope">{{ w.tryNoPlace }}</p>
            <p v-else-if="gps[i] && gps[i].state !== 'looking' && gps[i].state !== 'here'" class="nope">{{ w.gps[gps[i].state](gps[i].acc) }}</p>
          </template>
          <div v-if="!state.open[i].cd && !state.open[i].an && !state.open[i].gp" class="answer">
            <button class="go wide" :disabled="busy === `s${i}`" @click="tryAnswer(i, 'none')">{{ w.done }}</button>
          </div>
          <p v-if="state.open[i].lk?.re" class="reuse">🔁 {{ w.lockReuse(state.open[i].lk.re.n, state.open[i].lk.re.ti) }}</p>
          <template v-if="state.open[i].cd">
            <p class="ask">{{ state.open[i].lk.t === "compass" ? w.compassAsk : w.dial }}</p>
            <div class="lock-wrap">
              <CompassLock
                v-if="state.open[i].lk.t === 'compass'"
                :ref="(el) => (locks[i] = el)"
                :length="state.open[i].lk.n || ''"
                v-model="dialled[i]"
                :words="w"
              />
              <LockSim
                v-else
                :ref="(el) => (locks[i] = el)"
                :type="state.open[i].lk.t"
                :length="state.open[i].lk.n || ''"
                v-model="dialled[i]"
                :size="1.25"
              />
            </div>
            <button class="go wide" :disabled="busy === `s${i}`" @click="tryAnswer(i, 'lock')">{{ busy === `s${i}` ? "…" : w.openLock }}</button>
          </template>
          <template v-if="state.open[i].pk">
            <p class="ask">👆 {{ w.pickAsk }}</p>
            <div class="picks">
              <button
                v-for="p in state.open[i].pk"
                :key="p.n"
                type="button"
                class="pick"
                :class="{ miss: wrong[i] && tapped[i] === p.n }"
                :disabled="busy === `s${i}`"
                :aria-label="p.n"
                @click="tryAnswer(i, 'pick', p.n)"
              >
                {{ p.e }}
              </button>
            </div>
          </template>
          <template v-if="state.open[i].an">
            <p v-if="state.open[i].pk" class="ask or">{{ w.orType }}</p>
            <p v-else-if="state.open[i].cd" class="ask or">{{ w.orAnswer }}</p>
            <p v-else-if="state.open[i].gp" class="ask or">{{ w.gpsOr }}</p>
            <form class="answer" @submit.prevent="tryAnswer(i, 'text')">
              <input v-model="typed[i]" dir="auto" autocomplete="off" :placeholder="w.answerPlaceholder" />
              <button class="go" :disabled="busy === `s${i}`">{{ busy === `s${i}` ? "…" : w.check }}</button>
            </form>
          </template>
          <p v-if="wrong[i]" class="nope">{{ w.wrong }}</p>
        </template>

        <!-- Not yet reachable. -->
        <template v-else>
          <h2><span class="num">{{ labels[i] }}</span> 🔒 {{ w.station(labels[i]) }}<small v-if="isWarm(i)" class="warm-tag">🔸 {{ w.warmUp }}</small></h2>
          <p v-if="whereNext(i)" class="where">📍 {{ whereNext(i) }}</p>
          <template v-if="state.boxes[i] && state.scanned?.[i] && !isWarm(i) && keyOf(i) >= 0 && !state.open[keyOf(i)] && !state.solved[keyOf(i)]">
            <p class="muted">{{ w.needPrevious(labels[keyOf(i)]) }}</p>
            <form class="answer" @submit.prevent="tryPrevious(i)">
              <input v-model="prevTyped[i]" dir="auto" autocomplete="off" :placeholder="w.answerPlaceholder" />
              <button class="go">{{ w.check }}</button>
            </form>
            <p v-if="wrong[`p${i}`]" class="nope">{{ w.wrong }}</p>
          </template>
          <p v-else-if="!state.boxes[i]" class="muted">📷 {{ w.scan }}</p>
          <p v-else class="muted">{{ isWarm(i) ? w.warmLocked(ownerLabel(i)) : w.solvePrevious }}</p>
        </template>
      </section>

      <section v-if="finale" class="card finale">
        <div class="treasure" aria-hidden="true">
          <span class="rays" />
          <span class="prize">🏆</span>
          <span class="gem g1">💎</span>
          <span class="gem g2">⭐</span>
          <span class="gem g3">🪙</span>
        </div>
        <h2>{{ w.finaleTitle }}</h2>
        <p><SpeakButton id="finale" :text="`${w.finaleTitle} ${finale}`" :lang="state.meta.l" :label="w.readAloud" />{{ finale }}</p>
      </section>

      <!-- A run's fastest table and problem reports (LiveBar puts them here). -->
      <div id="live-end" />
      <section v-if="report" class="card report">
        <h2>⏱️ {{ w.reportTitle }}</h2>
        <p v-if="report.total != null" class="total">{{ w.reportTotal(clock(report.total)) }}</p>
        <table>
          <thead>
            <tr><th>#</th><th>{{ w.reportTime }}</th><th>💡</th><th>✗</th></tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in report.s" :key="i">
              <td>{{ labels[i] ?? i + 1 }}</td>
              <td>{{ clock(r[0]) }}</td>
              <td>{{ r[1] || "" }}</td>
              <td>{{ r[2] || "" }}</td>
            </tr>
          </tbody>
        </table>
        <p class="muted">💡 {{ w.reportHints }} · ✗ {{ w.reportWrong }}</p>
        <button class="go wide" @click="sendReport">📤 {{ w.reportSend }}</button>
        <p v-if="sent === 'copied'" class="ask right">✓ {{ w.reportCopied }}</p>
        <p v-else-if="sent === 'show'" class="link-out" dir="ltr">{{ reportLink }}</p>
        <p class="muted">{{ w.reportWhat }}</p>
      </section>

      <footer>
        <button class="ghost small" @click="restart">↺ {{ w.restart }}</button>
        <span>Outdoor Escape · <a :href="privacyUrl" target="_blank" rel="noopener">{{ w.privacy }}</a></span>
      </footer>
    </template>
  </main>
</template>

<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  background: var(--bg-canvas) var(--texture, none);
  background-attachment: fixed;
  color: var(--ink-primary);
  font: 18px/1.55 "Heebo", system-ui, "Segoe UI", Arial, sans-serif;
  -webkit-tap-highlight-color: transparent;
}
</style>

<style scoped>
.play {
  max-width: 560px;
  margin: 0 auto;
  padding: 0 14px 40px;
}
.top {
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--bg-inverse);
  color: var(--ink-inverse);
  margin: 0 -14px 14px;
  padding: 14px 18px 12px;
}
h1 {
  font-family: "Rubik", "Heebo", system-ui, sans-serif;
  font-size: 23px;
  margin: 0;
  line-height: 1.2;
}
.top-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.way {
  margin: 10px 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--accent-secondary) 10%, var(--bg-card));
}
.way .far {
  margin: 0 0 8px;
  font-size: 1.25em;
  font-weight: 800;
}
.way .here-now {
  margin: 0 0 8px;
  font-weight: 800;
  color: var(--ok, #176842);
}
.way-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.way-row a.button {
  text-decoration: none;
}
.top-row h1 {
  flex: 1;
  min-width: 0;
}
.prefs {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.pref {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ink-inverse) 12%, transparent);
  color: var(--ink-inverse);
  cursor: pointer;
}
.pref[aria-pressed="true"] {
  background: color-mix(in srgb, var(--ink-inverse) 24%, transparent);
}
/* Larger text for the players who want it. */
.play.big {
  zoom: 1.15;
}
/* A station that opens slides into place. */
.card:not(.locked) {
  animation: rise 0.45s cubic-bezier(0.2, 0.7, 0.3, 1) both;
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .card:not(.locked) {
    animation: none;
  }
}
.progress {
  display: flex;
  gap: 5px;
}
.progress span {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: color-mix(in srgb, var(--ink-inverse) 22%, transparent);
}
.progress .open {
  background: var(--accent-highlight);
}
.progress .done {
  background: var(--accent-primary);
}
.offline {
  margin: 0 0 0.8rem;
  padding: 0.5rem 0.8rem;
  border-radius: 0.6rem;
  background: color-mix(in srgb, currentColor 8%, transparent);
  font-size: 0.9rem;
}
.intro {
  color: var(--ink-muted);
  white-space: pre-line;
}
.card {
  background: var(--bg-card);
  border: 1px solid color-mix(in srgb, var(--ink-muted) 22%, var(--bg-surface));
  border-radius: 18px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05), 0 10px 24px -16px rgb(0 0 0 / 0.35);
  padding: 18px 18px;
  margin-bottom: 14px;
  scroll-margin-top: 90px;
}
.card.locked {
  background: var(--bg-surface);
  opacity: 0.85;
}
.card.solved {
  border-color: var(--accent-secondary);
}
h2 {
  font-family: "Rubik", "Heebo", system-ui, sans-serif;
  font-size: 21px;
  margin: 0 0 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.num {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--accent-primary);
  color: var(--on-accent);
  display: grid;
  place-items: center;
  font-size: 14px;
}
.solved .num {
  background: var(--accent-secondary);
}
.locked .num {
  background: var(--ink-muted);
}
.card p {
  margin: 0 0 10px;
}
.where {
  font-weight: 600;
  color: var(--accent-primary);
}
.text {
  white-space: pre-line;
}
.muted,
.ask {
  color: var(--ink-muted);
}
.ask.right {
  color: var(--ok, #1f7a4a);
  font-weight: 700;
}
.opens {
  font-weight: 700;
}
.next b {
  color: var(--accent-primary);
}
.morse {
  margin: 12px 0;
}
/* A solved station's puzzle again: set apart from what it opened. */
.review {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed color-mix(in srgb, var(--ink-muted) 45%, transparent);
}
.morse .small {
  font-size: 13px;
  opacity: 0.75;
  margin: 6px 0 0;
}
.hints {
  margin: 6px 0 12px;
}
.reuse {
  font-size: 14px;
  border-inline-start: 3px solid var(--accent-highlight);
  padding: 4px 10px;
  margin: 8px 0;
}
.hint-wait {
  font-size: 13px;
  opacity: 0.75;
}
.hint {
  background: color-mix(in srgb, var(--accent-highlight) 16%, var(--bg-card));
  border-radius: 10px;
  padding: 8px 12px;
}
.answer {
  display: flex;
  gap: 8px;
}
.answer input {
  flex: 1;
  min-width: 0;
  font: inherit;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: var(--bg-field);
  color: inherit;
}
button {
  font: inherit;
  cursor: pointer;
}
.go {
  border: 0;
  border-radius: 12px;
  padding: 12px 20px;
  background: var(--accent-primary);
  color: var(--on-accent);
  font-weight: 700;
}
.go:disabled {
  opacity: 0.6;
}
.ghost.wide {
  width: 100%;
  margin-top: 8px;
}
.go.wide {
  width: 100%;
}
.ghost {
  border: 1.5px solid color-mix(in srgb, var(--ink-muted) 40%, transparent);
  background: transparent;
  color: inherit;
  border-radius: 12px;
  padding: 8px 14px;
}
.small {
  font-size: 14px;
  padding: 6px 12px;
}
.or {
  margin-top: 14px !important;
  text-align: center;
}
.lock-wrap {
  display: flex;
  justify-content: center;
  margin: 8px 0 16px;
}
.picks {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin: 6px 0 12px;
}
.pick {
  aspect-ratio: 1;
  font-size: 44px;
  line-height: 1;
  border-radius: 16px;
  border: 2px solid var(--line, #ddd);
  background: var(--card, #fff);
  cursor: pointer;
  font-family: "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
}
.pick:active {
  transform: scale(0.95);
}
.pick.miss {
  border-color: #c0392b;
  opacity: 0.45;
}
.warm-tag {
  margin-inline-start: 0.5em;
  font-size: 0.7em;
  font-weight: 600;
  color: var(--muted, #777);
  white-space: nowrap;
}
.tag-scan {
  display: block;
  width: 100%;
  margin: 4px 0 10px;
}
.tag-scan.on {
  animation: tag-pulse 1.4s ease-in-out infinite;
}
@keyframes tag-pulse {
  50% { opacity: 0.65; }
}
@media (prefers-reduced-motion: reduce) {
  .tag-scan.on { animation: none; }
}
.tag-how {
  margin: 4px 0 10px;
  font-weight: 600;
}
details.tag-code summary {
  cursor: pointer;
  font-size: 0.92em;
  opacity: 0.8;
  margin-bottom: 6px;
}
.nope {
  color: #c62828;
  font-weight: 600;
  margin-top: 8px !important;
}
.finale {
  text-align: center;
  border: 2px solid var(--accent-highlight);
}
.finale {
  overflow: hidden;
  background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--accent-highlight) 22%, var(--bg-card)), var(--bg-card) 70%);
}
.treasure {
  position: relative;
  height: 150px;
  display: grid;
  place-items: center;
}
.rays {
  position: absolute;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: repeating-conic-gradient(color-mix(in srgb, var(--accent-highlight) 45%, transparent) 0 10deg, transparent 10deg 20deg);
  mask: radial-gradient(circle, #000 25%, transparent 68%);
  animation: spin 14s linear infinite;
}
.prize {
  position: relative;
  font-size: 84px;
  line-height: 1;
  animation: rise 0.9s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.gem {
  position: absolute;
  font-size: 26px;
  animation: twinkle 1.8s ease-in-out infinite;
}
.g1 {
  top: 18px;
  inset-inline-start: 22%;
}
.g2 {
  top: 30px;
  inset-inline-end: 22%;
  animation-delay: 0.5s;
}
.g3 {
  bottom: 16px;
  inset-inline-start: 30%;
  animation-delay: 1s;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes rise {
  from {
    transform: translateY(40px) scale(0.3);
    opacity: 0;
  }
}
@keyframes twinkle {
  50% {
    transform: scale(1.3);
    opacity: 0.6;
  }
}
@media (prefers-reduced-motion: reduce) {
  .rays,
  .prize,
  .gem {
    animation: none;
  }
}
.finale h2 {
  justify-content: center;
}
.report table {
  width: 100%;
  border-collapse: collapse;
  margin: 8px 0;
  font-variant-numeric: tabular-nums;
}
.report th,
.report td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--line, #ddd);
  text-align: start;
}
.report .total {
  font-weight: 800;
  font-size: 18px;
  margin: 0;
}
.report .link-out {
  word-break: break-all;
  font-size: 12px;
  background: var(--bg-canvas, #f5f5f5);
  padding: 8px;
  border-radius: 8px;
  user-select: all;
}
footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--ink-muted);
  font-size: 13px;
  margin-top: 24px;
}
.empty {
  padding: 60px 20px;
  text-align: center;
  color: var(--ink-muted);
}
.tryout {
  margin: 12px 0;
  padding: 10px 14px;
  border: 2px dashed #b4690e;
  border-radius: 12px;
  background: #fff6e0;
  color: #5c3a06;
  font-size: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}
.tryout p {
  margin: 0;
  flex: 1 1 220px;
}
.notes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 8px 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fff6e0;
  color: #5c3a06;
  font-size: 14px;
}
.hotcold {
  margin-top: 10px;
  padding: 10px;
  border-radius: 12px;
  text-align: center;
  transition: background 0.6s;
}
.hotcold .heat {
  font-size: 24px;
  font-weight: 800;
  margin: 4px 0;
}
.hotcold .trend {
  font-size: 17px;
  font-weight: 700;
  margin: 0 0 8px;
}
.hotcold.cold { background: #dbeafe; }
.hotcold.cool { background: #e0f2f1; }
.hotcold.warm { background: #fef3c7; }
.hotcold.hot { background: #fed7aa; }
.hotcold.boiling,
.hotcold.here { background: #fecaca; }
/* A narrow phone: thinner margins, so the puzzles get the width. */
@media (max-width: 480px) {
  .play {
    padding-inline: 8px;
  }
  .top {
    margin-inline: -8px; /* still edge to edge */
  }
  .card {
    padding: 14px 12px;
  }
}
</style>
