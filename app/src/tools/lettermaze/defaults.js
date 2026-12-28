// What a new letter maze starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

const SAMPLES = {
  he: { message: "חפשו מתחת לשיטה" },
  en: { message: "Look under the acacia" },
  es: { message: "Buscad bajo la acacia" },
};

export const letterMazeDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  level: "medium",
  rows: "",
  cols: "",
  decoys: "everywhere",
  paper: "A4",
  instructions: true,
  answerKey: true,
  seed: 1,
  phone: false,
});
