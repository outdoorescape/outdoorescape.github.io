// How printed pages look: plain black on white (the default, easy on ink)
// or desert cards, like the Timna game's: a rounded dashed cut line, the
// title in sandstone and a coloured place pill. One choice for the whole studio.
import { ref, watch } from "vue";

const KEY = "outdoorescape.cardStyle.v1";
const store = typeof localStorage === "undefined" ? null : localStorage;
export const desertCards = ref(store?.getItem(KEY) === "desert");
watch(desertCards, (on) => store?.setItem(KEY, on ? "desert" : "plain"));
