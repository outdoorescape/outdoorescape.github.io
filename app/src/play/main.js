import { createApp } from "vue";
import PlayApp from "./PlayApp.vue";
import "@fontsource/heebo/400.css";
import "@fontsource/heebo/500.css";
import "@fontsource/heebo/700.css";
import "@fontsource/heebo/800.css";
import "@fontsource/rubik/700.css";
import "@fontsource/rubik/800.css";
import "../themes.css";
import { installStaleReload } from "../staleReload.js";

installStaleReload();
createApp(PlayApp).mount("#app");

// Once the game has been opened with signal, it opens again without one.
if ("serviceWorker" in navigator && !import.meta.env.DEV) {
  navigator.serviceWorker.register("./play-sw.js", { scope: "./play.html" }).catch(() => {});
}
