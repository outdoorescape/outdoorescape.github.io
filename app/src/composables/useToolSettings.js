import { getCurrentScope, onScopeDispose, reactive, ref, shallowRef, watch } from "vue";
import { lang } from "../i18n.js";

/**
 * A tool's settings, saved in the browser between visits.
 * Returns { s, input, reset }: `s` is bound to the form, `input` follows it
 * after a short pause so heavy work doesn't run on every keystroke.
 * defaults: an object, or a function returning one (e.g. per language).
 * When the language changes, settings still at the old language's example
 * (a sample message, a title) take the new language's; what the user typed stays.
 * Changes are kept as steps that undo() and redo() walk through (typing that
 * pauses less than `step` ms is one step); reset() is a step too, so it can be undone.
 */
export function useToolSettings(storageKey, defaults, { delay = 250, step = 600 } = {}) {
  // A deep copy, so lists in the settings never change the defaults themselves.
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const fresh = () => copy(typeof defaults === "function" ? defaults() : defaults);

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

  // History: `last` is the settings as of the latest step.
  let last = copy(s);
  const past = [];
  const future = [];
  const canUndo = ref(false);
  const canRedo = ref(false);
  const mark = () => {
    canUndo.value = past.length > 0;
    canRedo.value = future.length > 0;
  };
  let stepTimer;
  const commit = () => {
    clearTimeout(stepTimer);
    stepTimer = null;
    if (JSON.stringify(s) === JSON.stringify(last)) return;
    past.push(last);
    // Pictures live in some settings: keep the history to a modest size.
    let size = past.reduce((n, x) => n + JSON.stringify(x).length, 0);
    while (past.length > 1 && (past.length > 100 || size > 8e6)) size -= JSON.stringify(past.shift()).length;
    future.length = 0;
    last = copy(s);
    mark();
  };
  watch(
    s,
    () => {
      clearTimeout(stepTimer);
      stepTimer = setTimeout(commit, step);
    },
    { deep: true },
  );
  const go = (from, to) => {
    commit();
    if (!from.length) return false;
    to.push(last);
    last = from.pop();
    Object.assign(s, copy(last));
    mark();
    return true;
  };

  if (typeof defaults === "function") {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let before = fresh();
    watch(lang, () => {
      const now = fresh();
      for (const k of Object.keys(now)) if (same(s[k], before[k]) && !same(now[k], before[k])) s[k] = now[k];
      before = now;
    });
  }

  const api = {
    s,
    input,
    canUndo,
    canRedo,
    undo: () => go(past, future),
    redo: () => go(future, past),
    /** Back to the defaults, as a step that undo() takes back. */
    reset: () => {
      commit();
      Object.assign(s, fresh());
      commit();
    },
    /** Apply pending changes now (before printing). */
    flush: () => Object.assign(input, s),
  };
  // The tool on screen, for the undo buttons and keys.
  activeSettings.value = api;
  if (getCurrentScope())
    onScopeDispose(() => {
      clearTimeout(stepTimer);
      if (activeSettings.value === api) activeSettings.value = null;
    });
  return api;
}

/** The settings of the tool on screen (the latest made), or null. */
export const activeSettings = shallowRef(null);
