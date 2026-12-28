// The site's home page: language (shared with the studio), colour theme,
// the Timna stage tabs, the grille demo and the studio's list of challenges.
import "./landing.css";
import { CHALLENGES } from "../challenges.js";
import { THEMES, theme } from "../theme.js";
import { GRILLE, STAGES, TEXT } from "./messages.js";
import { featuredCards, loadFeatured } from "./featured.js";
import { buildInfo } from "../build.js";
import { createIcons, ArrowRight, Compass, FileText, LayoutGrid, Lock, MapPin, Mountain, Route, Save, Scissors, Zap } from "lucide";

const ICONS = { ArrowRight, Compass, FileText, LayoutGrid, Lock, MapPin, Mountain, Route, Save, Scissors, Zap };
// A few challenges to show here, each with a picture of its printed page;
// the rest are a click away in the studio.
const SHOWN = ["grille", "jigsaw", "red-filter", "crossword", "chess", "pentomino", "map", "cube"];
const READY = CHALLENGES.filter((c) => c.component);

const LANG_KEY = "outdoorescape.lang";
// The site's languages, each named in itself, for the switch.
const LANGS = [
  ["he", "עב", "עברית"],
  ["en", "EN", "English"],
  ["es", "ES", "Español"],
];
const saved = localStorage.getItem(LANG_KEY);
let lang = TEXT[saved] ? saved : "he";
let stage = 0;
let grilleOn = false;
let featured = [];

const $ = (id) => document.getElementById(id);

function applyLanguage() {
  const t = TEXT[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  document.title = t.title;
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const text = t[el.dataset.i18n];
    if (typeof text === "string") el.textContent = text;
    else if (typeof text === "function") el.textContent = text(READY.length);
  }
  localStorage.setItem(LANG_KEY, lang);
  renderLangs();
  renderStages();
  renderGrille();
  renderTools();
  renderThemes();
  renderFeatured();
  renderBuild();
}

function renderLangs() {
  $("lang-btns").replaceChildren(
    ...LANGS.map(([code, short, name]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.lang = code;
      b.textContent = short;
      b.title = name;
      b.ariaLabel = name;
      b.ariaPressed = String(code === lang);
      b.className = "px-2.5 sm:px-3 py-2 cursor-pointer transition-colors " + (code === lang ? "bg-inverse text-oninverse" : "hover:bg-card");
      b.onclick = () => {
        if (code === lang) return;
        lang = code;
        applyLanguage();
      };
      return b;
    }),
  );
}

function renderBuild() {
  const b = buildInfo(lang);
  const sha = b.url ? Object.assign(document.createElement("a"), { href: b.url, textContent: b.sha, target: "_blank", rel: "noopener", className: "font-mono hover:text-terracotta" }) : null;
  $("build").replaceChildren(...[b.label, b.label && sha ? " · " : "", sha].filter(Boolean));
}

function renderFeatured() {
  const t = TEXT[lang];
  $("featured-wrap").hidden = !featured.length;
  $("featured").replaceChildren(...featuredCards(featured, lang, { page: t.featuredPage, play: t.featuredPlay, stations: t.featuredStations }));
}

function renderStages() {
  const list = STAGES[lang];
  const tabs = $("stage-tabs");
  tabs.replaceChildren(
    ...list.map((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.role = "tab";
      b.ariaSelected = String(i === stage);
      b.className =
        "px-2.5 py-2.5 rounded-xl text-xs font-bold text-center transition-colors cursor-pointer " +
        (i === stage ? "bg-inverse text-oninverse shadow-xs" : "bg-card text-slatecanyon/75 hover:text-slatecanyon border border-slatecanyon/10");
      b.innerHTML = `<span class="block text-[11px] font-semibold opacity-90"></span><span></span>`;
      b.children[0].textContent = s.tag;
      b.children[1].textContent = s.short;
      b.onclick = () => {
        stage = i;
        renderStages();
      };
      return b;
    }),
  );
  const s = list[stage];
  $("stage-badge").textContent = s.badge;
  $("stage-title").textContent = s.title;
  $("stage-meta").textContent = s.meta;
  $("stage-desc").textContent = s.desc;
}

function renderGrille() {
  const g = GRILLE[lang];
  $("grille-btn").textContent = TEXT[lang][grilleOn ? "studioSimToggleActive" : "studioSimToggle"];
  $("grille-grid").replaceChildren(
    ...[...g.text].map((ch, i) => {
      const d = document.createElement("div");
      const open = g.open.includes(i);
      d.textContent = ch;
      d.className =
        "py-2 rounded-lg transition-all " +
        (!grilleOn
          ? "bg-card border border-slatecanyon/15 text-slatecanyon"
          : open
            ? "bg-brass/25 border-2 border-dashed border-terracotta text-slatecanyon font-extrabold"
            : "bg-inverse text-transparent select-none");
      return d;
    }),
  );
}

function renderTools() {
  $("tools").replaceChildren(
    ...SHOWN.map((id) => READY.find((c) => c.id === id))
      .filter(Boolean)
      .map((c) => {
        const a = document.createElement("a");
        a.href = `studio.html#/${c.id}`;
        a.className =
          "group flex flex-col rounded-2xl overflow-hidden bg-white/5 border border-white/12 hover:border-brass/60 hover:-translate-y-0.5 transition-all";
        a.innerHTML = `<span class="thumb relative grid place-items-center aspect-[16/10] overflow-hidden border-b border-white/10"><img alt="" loading="lazy" /><span class="absolute top-2 start-2 w-8 h-8 rounded-lg bg-slatedeep/90 grid place-items-center text-base" aria-hidden="true"></span></span><span class="p-3 sm:p-4"><span class="block font-bold text-white text-sm sm:text-base heading-font"></span><span class="hidden sm:block text-xs text-oninverse/70 leading-relaxed mt-1 line-clamp-2"></span></span>`;
        const img = a.querySelector("img");
        if (c.thumb === false) img.remove();
        else {
          // Pictures in Hebrew, English and Spanish; any other language shows English's.
          img.src = `thumbs/${["he", "es"].includes(lang) ? lang : "en"}/${c.id}.webp`;
          img.onerror = () => img.remove();
        }
        a.children[0].children[1].textContent = c.icon;
        a.children[1].children[0].textContent = c.name[lang] || c.name.en;
        a.children[1].children[1].textContent = c.desc[lang] || c.desc.en;
        return a;
      }),
  );
  $("all-tools").firstElementChild.textContent = TEXT[lang].toolsAll(READY.length);
}

function renderThemes() {
  $("themes").replaceChildren(
    ...Object.entries(THEMES).map(([id, info]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.title = info[lang] || info.en;
      b.ariaLabel = info[lang] || info.en;
      b.ariaPressed = String(theme.value === id);
      b.className = "w-6 h-6 rounded-full cursor-pointer border-2 " + (theme.value === id ? "border-slatecanyon" : "border-transparent");
      b.style.background = `linear-gradient(135deg, ${info.swatch[0]} 50%, ${info.swatch[1]} 50%)`;
      b.onclick = () => {
        theme.value = id;
        renderThemes();
      };
      return b;
    }),
  );
}

$("grille-btn").onclick = () => {
  grilleOn = !grilleOn;
  renderGrille();
};
applyLanguage();
createIcons({ icons: ICONS, attrs: { "aria-hidden": "true" } });
loadFeatured().then((items) => {
  featured = items;
  renderFeatured();
});
