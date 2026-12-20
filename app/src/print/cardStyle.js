// How printed pages look: coloured cards (the default), like the Timna
// game's, in the colours of the studio's colour theme: a rounded dashed cut
// line, headings in the theme's accent, tinted panels and a place pill. Or
// plain black on white, which is easy on ink. One choice for the whole studio.
import { ref, watch } from "vue";

const KEY = "outdoorescape.cardStyle.v1";
const store = typeof localStorage === "undefined" ? null : localStorage;
export const desertCards = ref(store?.getItem(KEY) !== "plain");
watch(desertCards, (on) => store?.setItem(KEY, on ? "desert" : "plain"));
