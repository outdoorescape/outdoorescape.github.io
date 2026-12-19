import { reactive, watch } from "vue";

/**
 * A tool's settings, saved in the browser between visits.
 * Returns { s, input, reset }: `s` is bound to the form, `input` follows it
 * after a short pause so heavy work doesn't run on every keystroke.
 * defaults: an object, or a function returning one (e.g. per language).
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

  return {
    s,
    input,
    reset: () => Object.assign(s, fresh()),
    /** Apply pending changes now (before printing). */
    flush: () => Object.assign(input, s),
  };
}
