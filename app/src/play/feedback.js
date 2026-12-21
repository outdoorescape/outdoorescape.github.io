// The phone game's small rewards and warnings: a short sound and a buzz for
// a right answer, a wrong one and the treasure, and the players' own choices
// (sound, night colours, larger text), kept on the phone.
import { reactive, watch } from "vue";

const KEY = "outdoorescape.play.prefs";
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
export const prefs = reactive({ sound: true, night: false, big: false, ...read() });
watch(prefs, () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // private mode: the choices last as long as the page
  }
});

// Notes made on the spot (no sound files to download): each is
// [frequency in Hz, start in s, length in s].
const TUNES = {
  right: [[660, 0, 0.12], [880, 0.1, 0.18]],
  wrong: [[220, 0, 0.16], [185, 0.12, 0.22]],
  treasure: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.4]],
};
let audio = null;
function play(name) {
  if (!prefs.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const now = audio.currentTime;
    for (const [hz, at, len] of TUNES[name]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = name === "wrong" ? "square" : "triangle";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(name === "wrong" ? 0.06 : 0.16, now + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(now + at);
      osc.stop(now + at + len + 0.02);
    }
  } catch {
    // no sound on this phone
  }
}
const buzz = (pattern) => navigator.vibrate?.(pattern);

export const feedback = {
  right: () => (play("right"), buzz([40, 60, 40])),
  wrong: () => (play("wrong"), buzz(120)),
  treasure: () => (play("treasure"), buzz([60, 80, 60, 80, 200])),
};
