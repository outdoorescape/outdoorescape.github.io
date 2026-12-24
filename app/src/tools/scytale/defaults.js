// What a new scytale strip starts with, until the organisers change it.
// The editor and the phone game both start from here.
import { EXAMPLE_MESSAGE } from "../exampleMessage.js";

export const scytaleDefaults = (lang) => ({
  message: EXAMPLE_MESSAGE[lang] ?? EXAMPLE_MESSAGE.he,
  rodD: 30,
  stripW: 12,
  fontPt: 14,
  perTurnAuto: true,
  lettersPerTurn: 10,
  filler: "random",
  keepSpaces: false,
  markStart: true,
  rodTemplate: true,
  answerKey: true,
  phone: false,
  paper: "A4",
  seed: 1,
});
