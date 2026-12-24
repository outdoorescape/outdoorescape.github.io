// What a new nonogram starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

// The same in every language.
export const nonogramDefaults = (lang) => ({
  source: "text",
  text: "472",
  weight: "normal",
  rows: 14,
  cols: 26,
  drawing: "",
  showGiven: true,
  instructions: true,
  answerKey: true,
  paper: "A4",
  seed: 1,
  phone: false,
});
