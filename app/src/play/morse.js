// Flashing a Morse message: the whole screen turns white for each signal,
// and, when asked and the phone allows it, the camera's light and a beep go
// with it. Over and over, until stopped. A dot is one unit, a dash three;
// one unit between signals, three between letters, seven between words and
// ten before it starts again.
//
// morseFlasher() uses no outside names, so its source can be copied into the
// organisers' page too (see gamepage.js).

export function morseFlasher() {
  const SPEEDS = { slow: 600, medium: 400, fast: 260 };

  /** words: [[".-", "-..."], ...] → [[on, units], ...], ending with the pause before it repeats. */
  function timeline(words) {
    const out = [];
    words.forEach((word, w) => {
      if (w) out.push([false, 7]);
      word.forEach((sym, l) => {
        if (l) out.push([false, 3]);
        [...String(sym)].forEach((s, k) => {
          if (k) out.push([false, 1]);
          out.push([true, s === "-" ? 3 : 1]);
        });
      });
    });
    out.push([false, 10]);
    return out;
  }

  let run = null;

  function stop() {
    if (!run) return;
    const r = run;
    run = null;
    clearTimeout(r.timer);
    r.light(false);
    if (r.track) r.track.stop();
    if (r.audio) r.audio.close();
    if (r.lock) r.lock.release().catch(() => {});
    r.box.remove();
    document.removeEventListener("keydown", r.onKey);
  }

  /**
   * Start flashing. words: as for timeline(). text: { title, stop, pause,
   * resume, paused, torch, sound, speed, slow, medium, fast, noTorch, round }. dir: "rtl" | "ltr".
   */
  function start(words, text, dir) {
    stop();
    const t = text || {};
    const box = document.createElement("div");
    box.setAttribute("dir", dir || "rtl");
    box.style.cssText =
      "position:fixed;inset:0;z-index:2147483000;background:#000;color:#bbb;display:flex;flex-direction:column;justify-content:space-between;align-items:center;font:16px system-ui,sans-serif;touch-action:manipulation";
    // The strip of buttons stays at the bottom, on the white too.
    box.innerHTML =
      '<div data-top style="padding:16px;text-align:center;opacity:.8"></div>' +
      '<div data-round style="font-size:14px;opacity:.6"></div>' +
      '<div data-bar style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:16px 16px calc(16px + env(safe-area-inset-bottom));background:#141414;color:#ddd;border-radius:16px 16px 0 0;width:100%;box-sizing:border-box;box-shadow:0 -2px 12px rgba(0,0,0,.35)">' +
      '<select data-speed style="font:inherit;padding:8px;border-radius:8px;width:auto;flex:none"></select>' +
      '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-sound> <span data-l-sound></span></label>' +
      '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-torch> <span data-l-torch></span></label>' +
      '<button data-pause style="font:inherit;font-weight:700;padding:10px 22px;border-radius:999px;border:0;background:#555;color:#fff"></button>' +
      '<button data-stop style="font:inherit;font-weight:700;padding:10px 22px;border-radius:999px;border:0;background:#c0392b;color:#fff"></button>' +
      "</div>";
    const $ = (k) => box.querySelector(`[data-${k}]`);
    $("top").textContent = t.title || "";
    $("l-sound").textContent = t.sound || "🔊";
    $("l-torch").textContent = t.torch || "🔦";
    $("stop").textContent = t.stop || "■";
    $("pause").textContent = t.pause || "⏸";
    for (const k of ["slow", "medium", "fast"]) {
      const o = document.createElement("option");
      o.value = k;
      o.textContent = t[k] || k;
      $("speed").append(o);
    }
    $("speed").value = "medium";
    document.body.append(box);

    const r = { box, timer: 0, track: null, audio: null, osc: null, gain: null, lock: null, step: 0, round: 1 };
    const steps = timeline(words);
    r.light = (on) => {
      box.style.background = on ? "#fff" : "#000";
      $("top").style.visibility = on ? "hidden" : "visible";
      $("round").style.visibility = on ? "hidden" : "visible";
      if (r.gain) r.gain.gain.setTargetAtTime(on && $("sound").checked ? 0.25 : 0, r.audio.currentTime, 0.005);
      if (r.track) r.track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {});
    };
    r.onKey = (e) => e.key === "Escape" && stop();
    document.addEventListener("keydown", r.onKey);
    $("stop").addEventListener("click", stop);
    // Pause: dark, waiting; it carries on from the start of the message.
    $("pause").addEventListener("click", () => {
      if (run !== r) return;
      r.paused = !r.paused;
      $("pause").textContent = r.paused ? t.resume || "▶" : t.pause || "⏸";
      clearTimeout(r.timer);
      if (r.paused) {
        r.light(false);
        $("round").textContent = t.paused || "";
      } else {
        r.step = 0;
        r.timer = setTimeout(tick, 800);
      }
    });
    $("sound").addEventListener("change", () => {
      if (!$("sound").checked || r.audio) return;
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      r.audio = new A();
      r.osc = r.audio.createOscillator();
      r.gain = r.audio.createGain();
      r.osc.frequency.value = 650;
      r.gain.gain.value = 0;
      r.osc.connect(r.gain).connect(r.audio.destination);
      r.osc.start();
    });
    $("torch").addEventListener("change", async () => {
      if (!$("torch").checked) {
        if (r.track) r.track.stop();
        r.track = null;
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities ? track.getCapabilities() : {};
        if (!caps.torch) throw new Error("no torch");
        r.track = track;
      } catch {
        $("torch").checked = false;
        $("round").textContent = t.noTorch || "";
      }
    });
    if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => (r.lock = l)).catch(() => {});
    run = r;

    const tick = () => {
      if (run !== r || r.paused) return;
      const [on, units] = steps[r.step];
      r.light(on);
      if (r.step === 0 && t.round) $("round").textContent = typeof t.round === "function" ? t.round(r.round) : String(t.round).replace("{n}", r.round);
      r.step = (r.step + 1) % steps.length;
      if (r.step === 0) r.round++;
      r.timer = setTimeout(tick, units * SPEEDS[$("speed").value]);
    };
    // A moment to point the phone before the first signal.
    r.timer = setTimeout(tick, 1500);
  }

  return { timeline, start, stop, SPEEDS };
}
