import { createApp } from "vue";
import App from "./App.vue";
import "@fontsource/frank-ruhl-libre/400.css";
import "@fontsource/frank-ruhl-libre/700.css";
import "./style.css";
import "./styles/tool.css";
import "./theme.js";
import { installImposition } from "./print/impose.js";

installImposition();
createApp(App).mount("#app");
