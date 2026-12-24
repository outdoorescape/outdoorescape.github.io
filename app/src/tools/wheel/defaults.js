// What a new cipher wheel starts with, until the organisers change it.
// The editor and the phone game both start from here.
import { EXAMPLE_MESSAGE } from "../exampleMessage.js";

export const wheelDefaults = (lang) => ({
  message: EXAMPLE_MESSAGE[lang] ?? EXAMPLE_MESSAGE.he,
  shift: 0,
  seed: 1,
  clue: "pair",
  clueText: "",
  paper: "A4",
  answerKey: true,
  phone: false,
});
