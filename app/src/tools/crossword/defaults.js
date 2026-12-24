// What a new crossword starts with, until the organisers change it.
// The editor and the phone game both start from here.
import { CROSSWORD_DEFAULTS } from "./crossword.js";

export const crosswordDefaults = (lang) => ({
  ...(CROSSWORD_DEFAULTS[lang] || CROSSWORD_DEFAULTS.he),
  title: "",
  letterCounts: true,
  secretBoxes: true,
  paper: "A4",
  answerKey: true,
  phone: false,
  seed: 1,
});
