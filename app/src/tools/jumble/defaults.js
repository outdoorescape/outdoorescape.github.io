// What a new word jumble starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

const EXAMPLES = {
  he: { answer: "חול", words: "נחש = זוחל בין הסלעים\nואדי = נחל שמתמלא רק בחורף\nגמל = הולך במדבר שבוע בלי לשתות" },
  es: { answer: "POZO", words: "PALMERA = el árbol del oasis\nOASIS = agua en medio del desierto\nZORRO = caza de noche entre las dunas\nCAMELLO = cruza el desierto" },
  en: { answer: "WELL", words: "WIND = it moves the dunes\nTENT = where you sleep at camp\nCAMEL = it crosses the desert\nPALM = a tree at the oasis" },
};

export const jumbleDefaults = (lang) => ({
  ...(EXAMPLES[lang] || EXAMPLES.he),
  mixOrder: false,
  title: "",
  instructions: "",
  paper: "A5",
  landscape: false,
  answerKey: true,
  phone: false,
  seed: 1,
});
