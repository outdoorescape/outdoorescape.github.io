// Where the server is, and Google sign-in's client id. Both come from the
// build (VITE_SERVER_URL, VITE_GOOGLE_CLIENT_ID, e.g. in app/.env.local or the
// deploy workflow). Without them the studio works as before, with no accounts.
export const SERVER = String(import.meta.env.VITE_SERVER_URL || "").replace(/\/+$/, "");
export const GOOGLE_CLIENT_ID = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || "");
export const accountsOn = !!(SERVER && GOOGLE_CLIENT_ID);
