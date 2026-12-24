// What a new chess puzzle starts with, until the organisers change it.
// The editor and the phone game both start from here.

export const chessDefaults = () => ({
  message: "435", // the code: one board per digit (or letter)
  by: "rank", // rank: the digit 1–8 | file: the letter a–h
  level: "medium",
  layout: "pages", // pages: a board per page, to hang in different places | one: all on one page
  custom: {}, // board index → the organiser's own position (FEN)
  answerKey: true,
  paper: "A6",
  landscape: true, // a board per card: the board beside its words, like the Timna cards
  seed: 1,
  phone: false,
});
