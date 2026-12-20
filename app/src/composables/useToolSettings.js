import { reactive, watch } from "vue";
import { lang } from "../i18n.js";

/**
 * A tool's settings, saved in the browser between visits.
 * Returns { s, input, reset }: `s` is bound to the form, `input` follows it
 * after a short pause so heavy work doesn't run on every keystroke.
 * defaults: an object, or a function returning one (e.g. per language).
 * When the language changes, settings still at the old language's example
 * (a sample message, a title) take the new language's; what the user typed stays.
 */
export function useToolSettings(storageKey, defaults, { delay = 250 } = {}) {
  const fresh = () => ({ ...(typeof defaults === "function" ? defaults() : defaults) });

  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    saved = {};
  }

  const s = reactive({ ...fresh(), ...saved });
  const input = reactive({ ...s });

  let timer;
  watch(
    s,
    () => {
      localStorage.setItem(storageKey, JSON.stringify(s));
      clearTimeout(timer);
      timer = setTimeout(() => Object.assign(input, s), delay);
    },
    { deep: true },
  );

  if (typeof defaults === "function") {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let before = fresh();
    watch(lang, () => {
      const now = fresh();
      for (const k of Object.keys(now)) if (same(s[k], before[k]) && !same(now[k], before[k])) s[k] = now[k];
      before = now;
    });
  }

  return {
    s,
    input,
    reset: () => Object.assign(s, fresh()),
    /** Apply pending changes now (before printing). */
    flush: () => Object.assign(input, s),
  };
}
