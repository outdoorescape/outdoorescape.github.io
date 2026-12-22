// Checking a Google sign-in: the browser gets an ID token (a JWT signed by
// Google) from Google's sign-in button and sends it here. We check its
// signature against Google's published keys, that it was made for our client
// id, and that it hasn't expired.

const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

let cache = { keys: null, until: 0 };
/** Google's public keys, kept for an hour. */
export async function googleKeys(now = Date.now()) {
  if (cache.keys && now < cache.until) return cache.keys;
  const res = await fetch(CERTS);
  if (!res.ok) throw new Error("google-keys");
  const { keys } = await res.json();
  cache = { keys, until: now + 3600_000 };
  return keys;
}

export const b64urlBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

/**
 * The token's claims ({ sub, email, name, picture, ... }) when it is good,
 * otherwise throws. getKeys: () => the JWKS keys (for tests).
 */
export async function verifyGoogle(token, clientId, { getKeys = googleKeys, now = Date.now() } = {}) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || !clientId) throw new Error("bad-token");
  const [h, p, s] = parts;
  const header = json(h);
  if (header.alg !== "RS256") throw new Error("bad-token");
  const jwk = (await getKeys()).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("bad-token");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const good = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(s), new TextEncoder().encode(`${h}.${p}`));
  if (!good) throw new Error("bad-token");
  const claims = json(p);
  if (!ISSUERS.has(claims.iss) || claims.aud !== clientId || !(claims.exp * 1000 > now)) throw new Error("bad-token");
  if (claims.email && claims.email_verified === false) throw new Error("bad-token");
  return claims;
}
