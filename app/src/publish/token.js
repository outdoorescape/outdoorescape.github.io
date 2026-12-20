// The publishing token, shared by every screen that needs it: the setup page,
// each event's publish bar, the events list and the delete dialog.
import { ref } from "vue";
import { checkToken, savedToken, saveToken, tokenRemembered } from "./github.js";

export const token = ref(savedToken());
export const remembered = ref(tokenRemembered());

/** Check a token with GitHub, then keep it (throws PublishError when it can't write). */
export async function connect(value, { remember = false } = {}) {
  const t = value.trim();
  await checkToken(t);
  saveToken(t, { remember });
  token.value = t;
  remembered.value = remember;
}

export function disconnect() {
  saveToken("");
  token.value = "";
  remembered.value = false;
}
