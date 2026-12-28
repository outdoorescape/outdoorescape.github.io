// What a new lock code starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

export const lockCodeDefaults = (lang) => ({
  answer: { he: "מעיין", es: "MONTAÑA" }[lang] || "SPRING",
  latin: "", // Latin letters: "en", "es", or "" to tell from the answer (Ñ or accents: Spanish)
  method: "keypad",
  gematriaBy: "word",
  digits: "",
  instructions: "",
  paper: "A6",
  blanks: true,
  card: true,
  answerKey: true,
  phone: false,
});
