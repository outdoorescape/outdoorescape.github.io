// What a new overlay starts with, until the organisers change it.
// The editor and the phone game both start from here.

import { EXAMPLE_MESSAGE } from "../exampleMessage.js";

const DEFAULTS = {
  he: { message: EXAMPLE_MESSAGE.he },
  en: { message: EXAMPLE_MESSAGE.en },
  es: { message: EXAMPLE_MESSAGE.es ?? "La llave está bajo la roca de la seta" },
};

export const overlayDefaults = (lang) => ({
  ...(DEFAULTS[lang] || DEFAULTS.he),
  pixel: 2.5,
  paper: "A4",
  mirror: false,
  preview: false,
  answerKey: true,
  phone: false,
  seed: 1,
});
