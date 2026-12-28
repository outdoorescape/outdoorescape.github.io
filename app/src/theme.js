// Colour themes for the studio's screens (see style.css); printed sheets stay
// black on white. The choice is remembered in this browser.
import { ref, watchEffect } from "vue";

const KEY = "outdoorescape.theme";

export const THEMES = {
  sandstone: { he: "אבן חול", en: "Sandstone", es: "Arenisca", swatch: ["#9e3b18", "#efe0d1"] },
  desert: { he: "מדבר", en: "Desert", es: "Desierto", swatch: ["#c4532b", "#f2e8d9"] },
  north: { he: "צפון", en: "North", es: "Norte", swatch: ["#1f5e43", "#e4ece6"] },
  coast: { he: "חוף", en: "Coast", es: "Costa", swatch: ["#1768ac", "#eaeff2"] },
  flowers: { he: "פריחה", en: "Flowers", es: "Flores", swatch: ["#c83349", "#f3ecef"] },
  deadsea: { he: "ים המלח", en: "Dead Sea", es: "Mar Muerto", swatch: ["#1f6b8a", "#ebe6dc"] },
  redsea: { he: "ים סוף", en: "Red Sea", es: "Mar Rojo", swatch: ["#c2392f", "#e4eff2"] },
  sun: { he: "שמש חזקה", en: "Bright sun", es: "Sol fuerte", swatch: ["#b3360f", "#ffffff"] },
  night: { he: "לילה", en: "Night", es: "Noche", swatch: ["#e0864f", "#11161c"] },
};

const saved = localStorage.getItem(KEY);
export const theme = ref(THEMES[saved] ? saved : "sandstone");

watchEffect(() => {
  document.documentElement.dataset.theme = theme.value;
  localStorage.setItem(KEY, theme.value);
});
