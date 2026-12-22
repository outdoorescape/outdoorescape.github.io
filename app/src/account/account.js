// Who is signed in on this browser: { user, token } kept in localStorage.
// Signing in goes through Google's button, which hands us an ID token for
// the server to check.
import { reactive } from "vue";
import { api } from "./api.js";
import { GOOGLE_CLIENT_ID } from "./config.js";

const KEY = "outdoorescape.account.v1";
function load() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY));
    return a?.token && a?.user ? a : { user: null, token: "" };
  } catch {
    return { user: null, token: "" };
  }
}
export const account = reactive(load());
const keep = () => localStorage.setItem(KEY, JSON.stringify({ user: account.user, token: account.token }));

export async function signInWith(credential) {
  const { token, user } = await api("/auth/google", { method: "POST", body: { credential } });
  Object.assign(account, { token, user });
  keep();
  return user;
}

export async function signOut() {
  const token = account.token;
  Object.assign(account, { token: "", user: null });
  localStorage.removeItem(KEY);
  if (token) await api("/auth/signout", { method: "POST", token }).catch(() => {});
}

/**
 * Delete the account on the server, with everything kept for it. confirm: its
 * email, typed again. The events stay on this computer, as local ones.
 */
export async function deleteAccount(confirm) {
  await api("/me", { method: "DELETE", token: account.token, body: { confirm } });
  Object.assign(account, { token: "", user: null });
  localStorage.removeItem(KEY);
}

/** The account as the server has it now (a name or what it may do changed). */
export function updateUser(user) {
  if (!account.user || user?.id !== account.user.id) return;
  account.user = user;
  keep();
}

/** The server said this browser's session is over: forget it. */
export function sessionEnded() {
  Object.assign(account, { token: "", user: null });
  localStorage.removeItem(KEY);
}

// Google's sign-in script, loaded once, when a button is first shown.
let gis = null;
function loadGoogle() {
  gis ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve(window.google);
    s.onerror = () => {
      gis = null;
      reject(new Error("google"));
    };
    document.head.append(s);
  });
  return gis;
}

/** Show Google's sign-in button in `el`; onDone(user) or onError(code). */
export async function googleButton(el, { lang = "he", onDone, onError }) {
  const google = await loadGoogle();
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: async ({ credential }) => {
      try {
        onDone?.(await signInWith(credential));
      } catch (e) {
        onError?.(e.code || "server");
      }
    },
  });
  google.accounts.id.renderButton(el, { theme: "outline", size: "large", shape: "pill", text: "signin_with", locale: lang });
}
