import { createApp } from "vue";
import PlayApp from "./PlayApp.vue";
import "../themes.css";

createApp(PlayApp).mount("#app");

// Once the game has been opened with signal, it opens again without one.
if ("serviceWorker" in navigator && !import.meta.env.DEV) {
  navigator.serviceWorker.register("./play-sw.js", { scope: "./play.html" }).catch(() => {});
}
