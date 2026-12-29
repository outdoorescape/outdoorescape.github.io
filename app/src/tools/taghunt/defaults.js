// What a new tag hunt starts with. The editor and the phone game both start
// from here, so a station nobody has opened yet is the same on both.
import { DEFAULT_MARKS } from "./taghunt.js";

export const tagHuntDefaults = (lang) => ({
  code: "4721",
  marks: DEFAULT_MARKS.slice(0, 4).join(" "),
  title: "",
  cards: true, // cards to hide instead of tags (a game without phones, or a spare set)
  answerKey: true,
  phone: true, // the tags: read with the phone
  paper: "A5",
});
