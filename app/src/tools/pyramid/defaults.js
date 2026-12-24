// What a new number pyramid starts with, until the organisers change it.
// The editor and the phone game both start from here.

export const pyramidDefaults = () => ({
  code: "352",
  rows: 5,
  level: "medium",
  title: "",
  instructions: "",
  paper: "A5",
  landscape: true,
  answerKey: true,
  phone: false,
  seed: 1,
});
