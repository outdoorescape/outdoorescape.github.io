// What a new knight's tour starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

const SAMPLES = {
  he: { message: "מתחת לסלע" },
  en: { message: "Under the rock" },
  es: { message: "Bajo la roca" },
};

export const knightDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  size: "",
  decoys: "some",
  start: "star",
  how: "words", // words | picture | none: how the moves are explained
  answerKey: true,
  paper: "A5",
  seed: 1,
  phone: false,
});
