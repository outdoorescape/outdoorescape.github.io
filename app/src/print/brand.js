// The Outdoor Escape logo and address at the foot of printed pages. On by
// default; one choice for the whole studio.
import { ref, watch } from "vue";

const KEY = "outdoorescape.printBrand.v1";
const store = typeof localStorage === "undefined" ? null : localStorage;
export const brandOn = ref(store?.getItem(KEY) !== "off");
watch(brandOn, (on) => store?.setItem(KEY, on ? "on" : "off"));

export const BRAND_URL = "https://outdoorescape.github.io/";
export const BRAND_TEXT = "outdoorescape.github.io";
