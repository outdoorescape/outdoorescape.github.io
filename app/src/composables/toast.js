// Short messages that come and go at the bottom of the screen ("Saved",
// "Link copied"), instead of a line of text that stays on the page.
import { reactive } from "vue";

export const toasts = reactive([]);
let next = 1;

/** Show a message: kind is "ok", "err" or "info"; it goes after ms (errors stay longer). */
export function toast(text, { kind = "ok", ms } = {}) {
  const id = next++;
  toasts.push({ id, text, kind });
  setTimeout(() => dismiss(id), ms ?? (kind === "err" ? 7000 : 3200));
  return id;
}

export function dismiss(id) {
  const i = toasts.findIndex((x) => x.id === id);
  if (i >= 0) toasts.splice(i, 1);
}
