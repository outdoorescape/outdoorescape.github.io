// What a new tangram silhouette starts with. The editor and the phone game
// both start from here, so a station nobody has opened yet is the same on both.

// The same in every language. unit: a quarter of a large triangle's long
// side, in mm (25: a classic square of 10 cm); measure your own set's.
export const tangramDefaults = (lang) => ({
  code: "472",
  unit: 25,
  grid: false, // faint triangles inside the outline
  cutout: true, // a sheet of pieces to cut out, for players without a set
  title: "",
  answerKey: true,
  phone: false,
  paper: "A4",
  seed: 1,
});
