// What a new word search starts with, until the organisers change it.
// The editor and the phone game both start from here.
import { WORDSEARCH_DEFAULTS } from "./wordsearch.js";

export const wordSearchDefaults = (lang) => ({
  ...(WORDSEARCH_DEFAULTS[lang] || WORDSEARCH_DEFAULTS.he),
  level: "medium",
  rows: "",
  cols: "",
  paper: "A4",
  gridLines: true,
  instructions: true,
  answerKey: true,
  phone: false,
  seed: 1,
});
