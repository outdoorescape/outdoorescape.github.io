// What a new lock code starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

export const lockCodeDefaults = (lang) => ({
  answer: lang === "he" ? "מעיין" : "SPRING",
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
