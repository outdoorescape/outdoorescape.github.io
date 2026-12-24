// What a new message card starts with, until the organisers change it.
// The editor and the phone game both start from here.

import "./messages.js";
import { tIn } from "../../i18n.js";

export const noteDefaults = (lang) => ({
  icon: "🏆",
  heading: tIn(lang, "nt.defaultHeading"),
  text: tIn(lang, "nt.defaultText"),
  message: "",
  paper: "A5",
  landscape: true,
  phone: false,
});
