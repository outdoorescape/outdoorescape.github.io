// What a new slider decoder starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

// The same in every language: digits read the same everywhere.
export const sliderDefaults = (lang) => ({
  message: "4721",
  variant: "overlay", // overlay: a transparency over the card | window: a strip in a sleeve
  look: "auto", // auto | segments | fragments
  extra: 6,
  size: "",
  paper: "A4",
  numbers: true,
  answerKey: true,
  phone: false, // in the phone game: the strip slides on the screen
  seed: 1,
});
