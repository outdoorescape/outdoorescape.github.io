// When this copy of the site was built, and from which commit. Vite fills in
// __BUILD__ (vite.config.js); in GitHub Actions the commit is GITHUB_SHA.
/* global __BUILD__ */
export const BUILD = typeof __BUILD__ === "object" && __BUILD__ ? __BUILD__ : { sha: "", time: "" };

export const REPO = "https://github.com/outdoorescape/outdoorescape.github.io";

/** "Last deployed 20 Dec 2026, 18:40 · 3f2a1b9", in Hebrew, English or Spanish; parts for a link. */
export function buildInfo(lang = "he", build = BUILD) {
  const when = Date.parse(build.time);
  const date = Number.isNaN(when)
    ? ""
    : new Date(when).toLocaleString(({ he: "he-IL", es: "es-ES" })[lang] ?? "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const sha = /^[0-9a-f]{7,40}$/i.test(build.sha || "") ? build.sha.toLowerCase() : "";
  return {
    label: date ? (({ he: `עודכן לאחרונה ${date}`, es: `Última actualización: ${date}` })[lang] ?? `Last deployed ${date}`) : "",
    sha: sha.slice(0, 7),
    url: sha ? `${REPO}/commit/${sha}` : "",
  };
}
