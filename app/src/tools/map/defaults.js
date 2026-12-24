// What a new grid map starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

const SAMPLES = {
  he: { message: "חפשו ליד הבאר" },
  en: { message: "Look by the well" },
};

export const mapDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  rows: 8,
  cols: 8,
  labels: "auto",
  fill: "full",
  reuse: false,
  picture: false,
  title: "",
  gridLines: true,
  writeLines: true,
  paper: "A4",
  landscape: false,
  answerKey: true,
  phone: false,
  seed: 1,
});
