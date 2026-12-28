// What a new pentomino silhouette starts with. The editor and the phone game
// both start from here, so a station nobody has opened yet is the same on both.

// The same in every language. cell: a square's side in mm, as a wooden set's
// (2 cm is common); measure your own set's and change it to match.
export const pentominoDefaults = (lang) => ({
  code: "472",
  pieces: 5, // 3–8
  cell: 20,
  grid: true, // faint squares inside the outline
  cutout: true, // a sheet of pieces to cut out, for players without a set
  title: "",
  answerKey: true,
  phone: false,
  paper: "A4",
  seed: 1,
});
