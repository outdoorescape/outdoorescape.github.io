// Read-aloud for players who don't read yet: the phone's own voice reads the
// game's texts. Works offline when the phone has a voice for the language.
import { ref } from "vue";

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
const voices = ref([]);
function loadVoices() {
  voices.value = synth?.getVoices() || [];
}
if (synth) {
  loadVoices();
  synth.addEventListener?.("voiceschanged", loadVoices);
}

/** The language's code as voices name it ("he" is also "iw" on some phones). */
const codes = (lang) => (lang === "he" ? ["he", "iw"] : [lang]);

/** The accent to prefer where a language has several: Spanish from Spain. */
const PREFERRED = { es: "es-es" };

/** The best voice for a language from a list of voices, or null. */
export function voiceFor(list, lang) {
  const mine = list.filter((v) => codes(lang).some((c) => v.lang?.toLowerCase().startsWith(c)));
  const accent = PREFERRED[lang];
  const best = accent ? mine.filter((v) => v.lang.toLowerCase().replace("_", "-") === accent) : [];
  return best.find((v) => v.localService) || best[0] || mine.find((v) => v.localService) || mine[0] || null;
}

/** Text for reading: no emoji or arrows, which voices read out by name. */
export function speakable(text) {
  return String(text || "")
    .replace(/[\p{Extended_Pictographic}\u2190-\u21ff\u2700-\u27bf\ufe0f\u200d]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** What is being read now (a key the caller chose), or "". */
export const speaking = ref("");

export function canSpeak(lang) {
  return !!synth && !!voiceFor(voices.value, lang);
}

/** Read the text aloud; the same key again stops it. */
export function say(key, text, lang) {
  if (!synth) return;
  const again = speaking.value === key;
  synth.cancel();
  speaking.value = "";
  if (again) return;
  const words = speakable(text);
  if (!words) return;
  const u = new SpeechSynthesisUtterance(words);
  const voice = voiceFor(voices.value, lang);
  if (voice) u.voice = voice;
  u.lang = voice?.lang || ({ he: "he-IL", es: "es-ES" })[lang] || "en-GB";
  u.rate = 0.9;
  u.onend = u.onerror = () => {
    if (speaking.value === key) speaking.value = "";
  };
  speaking.value = key;
  synth.speak(u);
}

export function stopSpeaking() {
  synth?.cancel();
  speaking.value = "";
}
