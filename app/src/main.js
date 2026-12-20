import { createApp } from "vue";
import App from "./App.vue";
import "@fontsource/heebo/400.css";
import "@fontsource/heebo/500.css";
import "@fontsource/heebo/700.css";
import "@fontsource/heebo/800.css";
import "@fontsource/rubik/700.css";
import "@fontsource/rubik/800.css";
import "@fontsource/frank-ruhl-libre/400.css";
import "@fontsource/frank-ruhl-libre/700.css";
import "./style.css";
import "./styles/tool.css";
import "./theme.js";
import { installImposition } from "./print/impose.js";

installImposition();
createApp(App).mount("#app");
