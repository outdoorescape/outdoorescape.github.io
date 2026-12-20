// Colour themes for the studio's screens (see style.css); printed sheets stay
// black on white. The choice is remembered in this browser.
import { ref, watchEffect } from "vue";

const KEY = "outdoorescape.theme";

export const THEMES = {
  desert: { he: "מדבר", en: "Desert", swatch: ["#c4532b", "#f2e8d9"] },
  north: { he: "צפון", en: "North", swatch: ["#1f5e43", "#e4ece6"] },
  coast: { he: "חוף", en: "Coast", swatch: ["#1768ac", "#eaeff2"] },
  flowers: { he: "פריחה", en: "Flowers", swatch: ["#c83349", "#f3ecef"] },
};

const saved = localStorage.getItem(KEY);
export const theme = ref(THEMES[saved] ? saved : "desert");

watchEffect(() => {
  document.documentElement.dataset.theme = theme.value;
  localStorage.setItem(KEY, theme.value);
});
