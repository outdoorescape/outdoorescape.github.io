// What a new number puzzle starts with, until the organisers change it.
// The editor and the phone game both start from here.

export const numberPuzzleDefaults = () => ({
  size: 6,
  level: "medium",
  codeLength: 4,
  code: "",
  markStyle: "square",
  paper: "A4",
  instructions: true,
  answerKey: true,
  phone: false,
  seed: 1,
});
