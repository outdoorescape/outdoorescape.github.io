// What a new matchstick puzzle starts with. The editor and the phone game
// both start from here, so a station nobody has opened yet is the same on both.

// The same in every language.
export const matchstickDefaults = (lang) => ({
  code: "472",
  kind: "move", // move | remove | add | mix
  ops: "both", // both | plus | minus
  title: "",
  answerKey: true,
  phone: false,
  paper: "A4",
  seed: 1,
});
