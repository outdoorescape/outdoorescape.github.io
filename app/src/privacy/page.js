// The privacy page: the policy in the site's language (shared with the
// studio), with a switch to the other ones.
import "@fontsource/heebo/400.css";
import "@fontsource/heebo/700.css";
import "../style.css";
import "../theme.js";
import "./privacy.css";
import { LANG_NAMES, POLICY, UPDATED } from "./text.js";

const KEY = "outdoorescape.lang";
let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem(KEY) || "he";
if (!POLICY[lang]) lang = "he";

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, attrs);
  e.append(...kids);
  return e;
}

function render() {
  const p = POLICY[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  document.title = `Outdoor Escape – ${p.title}`;
  const switcher = el(
    "span",
    { style: "display:flex;gap:6px;flex-wrap:wrap" },
    ...Object.keys(POLICY)
      .filter((code) => code !== lang)
      .map((code) => {
        const b = el("button", { className: "lang", type: "button", textContent: LANG_NAMES[code], lang: code });
        b.onclick = () => {
          lang = code;
          localStorage.setItem(KEY, lang);
          render();
        };
        return b;
      }),
  );
  const root = document.getElementById("privacy");
  root.replaceChildren(
    el("nav", {}, el("a", { href: "studio.html", textContent: `${lang === "he" ? "→" : "←"} ${p.back}` }), switcher),
    el("h1", { textContent: p.title }),
    el("p", { className: "updated", textContent: `${p.updated} ${new Date(UPDATED).toLocaleDateString({ he: "he-IL", es: "es-ES" }[lang] || "en-GB", { day: "numeric", month: "long", year: "numeric" })}` }),
    el("p", { className: "intro", textContent: p.intro }),
    ...p.sections.map(([head, paras]) => el("section", {}, el("h2", { textContent: head }), ...paras.map((x) => el("p", { textContent: x })))),
    el("footer", { textContent: "Outdoor Escape" }),
  );
}
render();
